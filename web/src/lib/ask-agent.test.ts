import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { askClaude } from "./ask-agent";
import { dashboard } from "./dashboard";
import { briefs, currentMonth, interviewsByMonth, tools, useCases } from "./demo-data";

const data = { dashboard: dashboard({ useCases, tools, briefs, interviewsByMonth, currentMonth }), useCases, tools, briefs };

function fake(response: Partial<Anthropic.Message>) {
  const requests: Anthropic.MessageCreateParamsNonStreaming[] = [];
  const client = { messages: { create: async (p: Anthropic.MessageCreateParamsNonStreaming) => (requests.push(p), response) } } as unknown as Anthropic;
  return { client, requests };
}

describe("askClaude", () => {
  it("returns the answer tool's text and keeps only valid sources", async () => {
    const { client, requests } = fake({
      stop_reason: "tool_use",
      content: [
        {
          type: "tool_use",
          id: "t",
          name: "answer",
          input: { answer: "7 tools have no owner.", sources: [{ type: "page", id: "/register?owner=no", label: "Register" }, { type: "person", id: "x", label: "Bob" }] },
        },
      ] as Anthropic.ContentBlock[],
    });
    const out = await askClaude("Which tools have no owner?", [{ question: "Hi", answer: "Hello" }], data, "en", client);
    expect(out.answer).toBe("7 tools have no owner.");
    expect(out.sources).toEqual([{ type: "page", id: "/register?owner=no", label: "Register" }]);
    expect(requests[0].messages).toHaveLength(3);
    expect(JSON.stringify(requests[0].system)).toContain("department level");
  });

  it("falls back to plain text if the model doesn't use the tool", async () => {
    const { client } = fake({ stop_reason: "end_turn", content: [{ type: "text", text: "About DKK 12,770.", citations: null }] as Anthropic.ContentBlock[] });
    expect((await askClaude("Spend?", [], data, "en", client)).answer).toBe("About DKK 12,770.");
  });

  it("asks for Danish and answers a refusal in Danish", async () => {
    const { client, requests } = fake({ stop_reason: "refusal", content: [] });
    const out = await askClaude("Hvad bruger vi?", [], data, "da", client);
    expect(out.answer).toMatch(/^Det kan jeg ikke hjælpe med/);
    expect(JSON.stringify(requests[0].system)).toContain("in Danish");
  });
});
