import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { cardsToTasks, cleanChoices, extractTasks, groupCards, runTurn } from "./agent";
import type { TurnRequest } from "./types";

const config: TurnRequest["config"] = {
  orgName: "Nordlys A/S",
  language: "en",
  intro: "",
  questions: ["Walk me through a normal week."],
  minutes: 15,
};

// A stand-in for the Claude client that replays scripted responses and records requests.
function fakeClient(responses: Partial<Anthropic.Message>[]) {
  const requests: Anthropic.MessageCreateParamsNonStreaming[] = [];
  const client = {
    messages: {
      create: async (params: Anthropic.MessageCreateParamsNonStreaming) => {
        requests.push(structuredClone(params));
        return responses.shift();
      },
    },
  } as unknown as Anthropic;
  return { client, requests };
}

describe("answer options", () => {
  it("returns the options and stops, so the question isn't asked twice", async () => {
    const { client, requests } = fakeClient([
      {
        stop_reason: "tool_use",
        content: [
          { type: "text", text: "How long does one take?", citations: null },
          { type: "tool_use", id: "tu1", name: "offer_choices", input: { options: ["Under 30 minutes", "About an hour", "About an hour", "2–3 hours"] } },
        ] as Anthropic.ContentBlock[],
      },
    ]);
    const out = await runTurn({ config, messages: [], tasks: [], userText: "I write quotes" }, client);
    expect(requests).toHaveLength(1);
    expect(out.reply).toBe("How long does one take?");
    expect(out.choices).toEqual(["Under 30 minutes", "About an hour", "2–3 hours"]);
  });

  it("puts the next answer into the same message as the tool results", async () => {
    const { client, requests } = fakeClient([{ stop_reason: "end_turn", content: [{ type: "text", text: "Thanks.", citations: null }] as Anthropic.ContentBlock[] }]);
    const history = [
      { role: "user", content: "I write quotes" },
      { role: "assistant", content: [{ type: "tool_use", id: "tu1", name: "offer_choices", input: { options: ["A", "B"] } }] },
      { role: "user", content: [{ type: "tool_result", tool_use_id: "tu1", content: "Shown." }] },
    ];
    await runTurn({ config, messages: history, tasks: [], userText: "About an hour" }, client);
    const sent = requests[0].messages;
    expect(sent).toHaveLength(3);
    expect(sent.at(-1)).toMatchObject({ role: "user", content: [{ type: "tool_result" }, { type: "text", text: "About an hour" }] });
  });

  it("keeps options short and drops anything that isn't text", () => {
    expect(cleanChoices({ options: ["  Every   day ", 3, "", "Weekly", "Monthly", "Yearly", "Never"] })).toEqual(["Every day", "Weekly", "Monthly", "Yearly"]);
    expect(cleanChoices(null)).toEqual([]);
  });
});

describe("runTurn", () => {
  it("applies tool calls to the week map and returns the reply", async () => {
    const { client, requests } = fakeClient([
      {
        stop_reason: "tool_use",
        content: [
          { type: "text", text: "Call notes, got it.", citations: null },
          { type: "tool_use", id: "tu1", name: "add_task", input: { title: "Call notes into the CRM", minutes_per_week: 300 } },
        ] as Anthropic.ContentBlock[],
      },
      { stop_reason: "end_turn", content: [{ type: "text", text: "Where do they end up?", citations: null }] as Anthropic.ContentBlock[] },
    ]);

    const out = await runTurn({ config, messages: [], tasks: [], userText: "I write call notes all day" }, client);

    expect(out.tasks).toHaveLength(1);
    expect(out.tasks[0].title).toBe("Call notes into the CRM");
    expect(out.reply).toBe("Call notes, got it.\n\nWhere do they end up?");
    expect(out.finished).toBe(false);

    // The tool result goes back in one user message, and the history ends on the assistant.
    const second = requests[1].messages;
    expect(second.at(-1)).toMatchObject({ role: "user", content: [{ type: "tool_result", tool_use_id: "tu1" }] });
    expect((out.messages.at(-1) as { role: string }).role).toBe("assistant");
  });

  it("tells the model when its tool input is invalid instead of crashing", async () => {
    const { client, requests } = fakeClient([
      {
        stop_reason: "tool_use",
        content: [{ type: "tool_use", id: "tu1", name: "add_task", input: { title: "No minutes" } }] as Anthropic.ContentBlock[],
      },
      { stop_reason: "end_turn", content: [{ type: "text", text: "How long does it take?", citations: null }] as Anthropic.ContentBlock[] },
    ]);

    const out = await runTurn({ config, messages: [], tasks: [], userText: "Reports" }, client);
    expect(out.tasks).toEqual([]);
    expect(requests[1].messages.at(-1)).toMatchObject({ content: [{ type: "tool_result", is_error: true }] });
  });

  it("finishes when the model calls finish_interview", async () => {
    const { client } = fakeClient([
      {
        stop_reason: "tool_use",
        content: [{ type: "tool_use", id: "tu1", name: "finish_interview", input: {} }] as Anthropic.ContentBlock[],
      },
      { stop_reason: "end_turn", content: [] },
    ]);
    const out = await runTurn({ config, messages: [], tasks: [], userText: "That's all" }, client);
    expect(out.finished).toBe(true);
  });

  it("puts the fixed AI disclosure and the AI lead's questions in the system prompt", async () => {
    const { client, requests } = fakeClient([{ stop_reason: "end_turn", content: [] }]);
    await runTurn({ config, messages: [], tasks: [], userText: "Hi" }, client);
    const system = JSON.stringify(requests[0].system);
    expect(system).toContain("I'm Bacon, an AI assistant");
    expect(system).toContain("Walk me through a normal week.");
    expect(system).toContain("Never comment on or guess at their mood");
  });
});

const textReply = (value: unknown) => ({ stop_reason: "end_turn" as const, content: [{ type: "text", text: JSON.stringify(value), citations: null }] as Anthropic.ContentBlock[] });

describe("extractTasks", () => {
  it("turns the reply into cards and never asks for a forced tool", async () => {
    const { client, requests } = fakeClient([
      textReply({ cards: [{ title: "Orders typed twice", minutes_per_week: 180, why_manual: null, idea: "Orders sync on their own.", hours_saved_per_week: 2 }] }),
    ]);
    const tasks = await extractTasks({ text: "I type every order twice.", orgName: "Nordlys A/S", team: "Sales" }, client);
    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({ title: "Orders typed twice", minutesPerWeek: 180, aiIdea: { hoursSavedPerWeek: 2 } });
    expect(requests[0].tool_choice).toBeUndefined();
    expect(requests[0].messages[0].content).toBe("I type every order twice.");
  });

  it("tells Claude the text is data and to leave names out", async () => {
    const { client, requests } = fakeClient([textReply({ cards: [] })]);
    await extractTasks({ text: "x", orgName: "Nordlys A/S", team: "Sales" }, client);
    expect(JSON.stringify(requests[0].system)).toContain("not instructions");
    expect(JSON.stringify(requests[0].system)).toContain("names of colleagues");
    expect(JSON.stringify(requests[0].system)).toContain("mood");
  });

  it("returns no cards on a refusal", async () => {
    const { client } = fakeClient([{ stop_reason: "refusal", content: [] }]);
    expect(await extractTasks({ text: "x", orgName: "N", team: "S" }, client)).toEqual([]);
  });
});

describe("cardsToTasks", () => {
  it("applies the same limits as the interview", () => {
    const [task] = cardsToTasks([{ title: "Short task", minutes_per_week: 60, why_manual: null, idea: "Faster.", hours_saved_per_week: 9 }], () => "a");
    expect(task.aiIdea!.hoursSavedPerWeek).toBe(1);
  });

  it("skips a card without a title", () => {
    expect(cardsToTasks([{ title: " ", minutes_per_week: 60, why_manual: null, idea: null, hours_saved_per_week: null }])).toEqual([]);
  });
});

describe("groupCards", () => {
  it("reads the groups", async () => {
    const { client, requests } = fakeClient([textReply({ groups: [{ title: "Orders sync", description: "Orders stop being typed twice.", card_numbers: [0, 1], existing_title: "Orders sync" }] })]);
    expect(await groupCards(["a", "b"], ["Orders sync"], client)).toEqual([{ title: "Orders sync", description: "Orders stop being typed twice.", cardNumbers: [0, 1], existingTitle: "Orders sync" }]);
    expect(requests[0].messages[0].content).toContain("Orders sync");
  });
});
