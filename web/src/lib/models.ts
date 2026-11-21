// AI models a use case can run on, with list prices per million tokens.
// Claude prices are Anthropic's list prices; others are entered per use case.

export type ModelId = "claude-opus-5-5" | "claude-sonnet-5-5" | "claude-haiku-5-5" | "licence" | "other";

export type Model = {
  id: ModelId;
  name: string;
  // USD per million tokens. null means it is entered per use case or included in a licence.
  inputUsd: number | null;
  outputUsd: number | null;
  goodFor: string;
};

export const MODELS: Model[] = [
  { id: "claude-haiku-5-5", name: "Claude Haiku 5.5", inputUsd: 0.1, outputUsd: 0.5, goodFor: "High volume, simple steps: sorting, tagging, short drafts" },
  { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5", inputUsd: 2, outputUsd: 10, goodFor: "Most tasks: summaries, drafts, reading documents" },
  { id: "claude-opus-5-5", name: "Claude Opus 5.5", inputUsd: 4, outputUsd: 20, goodFor: "The hardest reasoning and longer agent work" },
  { id: "licence", name: "Included in a licence", inputUsd: 0, outputUsd: 0, goodFor: "Bought tools like Microsoft 365 Copilot, priced per user" },
  { id: "other", name: "Other model", inputUsd: null, outputUsd: null, goodFor: "Enter its prices yourself" },
];

// A fixed rate keeps estimates stable. Shown next to every kroner amount that depends on it.
export const USD_TO_DKK = 6.9;

export const modelById = (id: ModelId) => MODELS.find((m) => m.id === id) ?? MODELS[1];
