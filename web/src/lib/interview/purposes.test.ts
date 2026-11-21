import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import { copyFor } from "./copy";
import { becomesUseCase, INTROS, purposeOr, questionFor, THEMES } from "./purposes";
import type { TurnRequest } from "./types";
import { applyToolCall, parseToolCall } from "./week-map";

vi.mock("server-only", () => ({}));
const { extractTasks, runTurn } = await import("./agent");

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

const base: TurnRequest["config"] = { orgName: "Nordlys A/S", language: "en", intro: "", questions: ["Walk me through a normal week."], minutes: 15 };

describe("purposes", () => {
  it("treats anything unknown as an AI use case round", () => {
    expect(purposeOr("challenges")).toBe("challenges");
    expect(purposeOr(undefined)).toBe("ai_use_cases");
    expect(purposeOr("surveys")).toBe("ai_use_cases");
  });

  it("asks each purpose's own question in the organisation's language", () => {
    expect(questionFor("ai_use_cases", "da")).toBe("Hvad tager for lang tid i din uge?");
    expect(questionFor("challenges", "da")).toContain("sværere");
    expect(questionFor("challenges", "en")).toContain("harder");
  });

  it("makes every card a use case in an AI round, and only AI or automation fixes in a challenges round", () => {
    expect(becomesUseCase("ai_use_cases", null)).toBe(true);
    expect(becomesUseCase("ai_use_cases", "process")).toBe(true);
    expect(becomesUseCase("challenges", "ai")).toBe(true);
    expect(becomesUseCase("challenges", "automation")).toBe(true);
    expect(becomesUseCase("challenges", "process")).toBe(false);
    expect(becomesUseCase("challenges", null)).toBe(false);
  });

  it("keeps the AI round's intro and themes as they were", () => {
    expect(INTROS.ai_use_cases).toBe("We want to find out where AI can save you time. There are no wrong answers.");
    expect(THEMES.ai_use_cases[0]).toBe("Walk me through a normal week. What takes up most of your time?");
  });

  it("talks about challenges, but keeps the same AI disclosure", () => {
    const ai = copyFor("da");
    const challenges = copyFor("da", "challenges");
    expect(challenges.yourWeek).toBe("Dine udfordringer");
    expect(challenges.disclosure).toBe(ai.disclosure);
    expect(challenges.capture.disclosure).toContain("Du taler med en AI");
    // Keys the overlay doesn't change are still there.
    expect(challenges.capture.whereWork).toBe(ai.capture.whereWork);
  });
});

describe("challenge cards", () => {
  it("keeps a valid kind, team list and fix, and drops anything else", () => {
    const call = parseToolCall("add_task", {
      title: "Orders wait for approval",
      minutes_per_week: 90,
      kind: "coordination",
      other_teams: ["Finance", "Finance", " Sales ", 7, "", "IT", "HR", "Legal", "Ops"],
      fix: "process",
    });
    expect(call).not.toBeNull();
    const { tasks } = applyToolCall([], call!, () => "c1");
    expect(tasks[0]).toMatchObject({ kind: "coordination", otherTeams: ["Finance", "Sales", "IT", "HR", "Legal"], fix: "process" });

    const odd = parseToolCall("add_task", { title: "Something", minutes_per_week: 30, kind: "mood", fix: "magic" });
    const plain = applyToolCall([], odd!, () => "c2").tasks[0];
    expect(plain.kind).toBeUndefined();
    expect(plain.fix).toBeUndefined();
  });
});

describe("the interviewer per purpose", () => {
  it("keeps the AI method for AI rounds", async () => {
    const { client, requests } = fakeClient([{ stop_reason: "end_turn", content: [] }]);
    await runTurn({ config: base, messages: [], tasks: [], userText: "Hi" }, client);
    const system = JSON.stringify(requests[0].system);
    expect(system).toContain("What makes a strong AI use case");
    const add = (requests[0].tools as Anthropic.Tool[]).find((t) => t.name === "add_task")!;
    expect(Object.keys(add.input_schema.properties ?? {})).not.toContain("kind");
  });

  it("asks about challenges in a challenges round, with the same hard rules", async () => {
    const { client, requests } = fakeClient([{ stop_reason: "end_turn", content: [] }]);
    const config = { ...base, purpose: "challenges" as const, team: "Sales", teams: ["Sales", "Finance", "IT"] };
    await runTurn({ config, messages: [], tasks: [], userText: "Hi" }, client);
    const system = JSON.stringify(requests[0].system);
    expect(system).toContain("I'm Bacon, an AI assistant");
    expect(system).toContain("Never comment on or guess at their mood");
    expect(system).toContain("never named colleagues");
    expect(system).toContain("Finance, IT");
    expect(system).not.toContain("What makes a strong AI use case");
    const add = (requests[0].tools as Anthropic.Tool[]).find((t) => t.name === "add_task")!;
    expect(Object.keys(add.input_schema.properties ?? {})).toEqual(expect.arrayContaining(["kind", "other_teams", "fix"]));
  });

  it("reads kind, teams and fix from written answers in a challenges round", async () => {
    const reply = {
      cards: [
        { title: "Orders wait for approval", minutes_per_week: 60, why_manual: null, idea: null, hours_saved_per_week: null, kind: "process", other_teams: ["Finance"], fix: "process" },
      ],
    };
    const { client, requests } = fakeClient([{ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(reply), citations: null }] as Anthropic.ContentBlock[] }]);
    const tasks = await extractTasks({ text: "Orders sit for days.", orgName: "Nordlys", team: "Sales", purpose: "challenges", teams: ["Sales", "Finance"] }, client);
    expect(JSON.stringify(requests[0].system)).toContain("Finance");
    expect(tasks[0]).toMatchObject({ kind: "process", otherTeams: ["Finance"], fix: "process" });
  });
});
