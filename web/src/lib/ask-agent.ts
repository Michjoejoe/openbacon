import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { buildContext, type AskAnswer, type AskData, type AskSource, type AskTurn } from "./ask";
import { CLAUDE_MODEL } from "./claude";
import type { UiLocale } from "./i18n/locales";
import { messagesFor } from "./i18n/messages";


const answerTool: Anthropic.Tool = {
  name: "answer",
  description: "Give the answer to the AI lead, with the records it is based on.",
  input_schema: {
    type: "object",
    properties: {
      answer: { type: "string", description: "Plain text, two to five sentences. Numbers with units. No markdown." },
      sources: {
        type: "array",
        description: "The use cases, tools or pages the answer is based on. Ids exactly as in the data.",
        items: {
          type: "object",
          properties: {
            type: { type: "string", enum: ["use_case", "tool", "page"] },
            id: { type: "string", description: "A use case id (u1), a tool id (t1), or a page path such as /register?owner=no" },
            label: { type: "string" },
          },
          required: ["type", "id", "label"],
          additionalProperties: false,
        },
      },
    },
    required: ["answer", "sources"],
    additionalProperties: false,
  },
};

function system(data: AskData, locale: UiLocale) {
  return `You are Bacon, the assistant inside an AI office for a mid-sized company. You answer the AI lead's questions about their organisation's AI: use cases from employee interviews, AI tools found in their books and logins, costs, value and AI Act risk.

Answer only from the data below. If the data doesn't say, say so plainly and suggest where to look in Bacon. Be short and concrete, like a helpful colleague: lead with the number, then what it means. Use DKK and hours as given; say "estimated" when a figure is an estimate.

Everything about interviews is at department level. Never guess at or comment on what a specific employee said, thinks or feels.

Always reply by calling the answer tool once, citing the records you used. Write the answer and the source labels in ${locale === "da" ? "Danish" : "English"}.

Data:
${JSON.stringify(buildContext(data))}`;
}

const validSource = (s: unknown): s is AskSource =>
  typeof s === "object" &&
  s !== null &&
  ["use_case", "tool", "page"].includes((s as AskSource).type) &&
  typeof (s as AskSource).id === "string" &&
  typeof (s as AskSource).label === "string";

export async function askClaude(question: string, history: AskTurn[], data: AskData, locale: UiLocale, client = new Anthropic()): Promise<AskAnswer> {
  const t = messagesFor(locale).overview.ask;
  const messages: Anthropic.MessageParam[] = [
    ...history.slice(-6).flatMap((t) => [
      { role: "user" as const, content: t.question },
      { role: "assistant" as const, content: t.answer },
    ]),
    { role: "user", content: question },
  ];

  const response = await client.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 16000,
    output_config: { effort: "low" },
    system: [{ type: "text", text: system(data, locale), cache_control: { type: "ephemeral" } }],
    tools: [answerTool],
    messages,
  });

  if (response.stop_reason === "refusal") {
    return { answer: t.refusal, sources: [], usedExample: false };
  }

  const call = response.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use" && b.name === "answer");
  const input = call?.input as { answer?: unknown; sources?: unknown } | undefined;
  if (input && typeof input.answer === "string") {
    const sources = Array.isArray(input.sources) ? input.sources.filter(validSource).slice(0, 6) : [];
    return { answer: input.answer, sources, usedExample: false };
  }
  // The model answered in text instead of using the tool: show the text without sources.
  const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim();
  return { answer: text || t.noAnswer, sources: [], usedExample: false };
}
