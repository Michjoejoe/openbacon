import type { FoundApp, FoundPayment } from "./types";

// The maintained list of AI vendors. Mirrors the ai_vendors seed in supabase/seed.sql
// and moves to the database once Supabase is connected.
export type AiVendor = { name: string; domains: string[]; billingPatterns: string[]; category: string };

export const AI_VENDORS: AiVendor[] = [
  { name: "OpenAI", domains: ["openai.com", "chatgpt.com"], billingPatterns: ["OPENAI", "CHATGPT"], category: "assistant" },
  { name: "Anthropic", domains: ["anthropic.com", "claude.ai"], billingPatterns: ["ANTHROPIC", "CLAUDE.AI"], category: "assistant" },
  { name: "Microsoft Copilot", domains: ["copilot.microsoft.com"], billingPatterns: ["MICROSOFT*COPILOT", "COPILOT"], category: "assistant" },
  { name: "Notion", domains: ["notion.so"], billingPatterns: ["NOTION"], category: "productivity" },
  { name: "Midjourney", domains: ["midjourney.com"], billingPatterns: ["MIDJOURNEY"], category: "image" },
  { name: "ElevenLabs", domains: ["elevenlabs.io"], billingPatterns: ["ELEVENLABS"], category: "voice" },
  { name: "Fireflies", domains: ["fireflies.ai"], billingPatterns: ["FIREFLIES"], category: "meetings" },
  { name: "Otter", domains: ["otter.ai"], billingPatterns: ["OTTER.AI"], category: "meetings" },
  { name: "Intercom", domains: ["intercom.com", "intercom.io"], billingPatterns: ["INTERCOM"], category: "chatbot" },
  { name: "Teamtailor", domains: ["teamtailor.com"], billingPatterns: ["TEAMTAILOR"], category: "recruitment" },
  { name: "Grammarly", domains: ["grammarly.com"], billingPatterns: ["GRAMMARLY"], category: "writing" },
  { name: "GitHub Copilot", domains: ["github.com", "githubcopilot.com"], billingPatterns: ["GITHUB"], category: "code" },
  { name: "Perplexity", domains: ["perplexity.ai"], billingPatterns: ["PERPLEXITY"], category: "search" },
  { name: "Jasper", domains: ["jasper.ai"], billingPatterns: ["JASPER"], category: "writing" },
  { name: "DeepL", domains: ["deepl.com"], billingPatterns: ["DEEPL"], category: "translation" },
];

const normalise = (s: string) => s.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/:?#]/)[0];

const domainMatches = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

export function matchApp(app: FoundApp, vendors: AiVendor[] = AI_VENDORS): AiVendor | null {
  const hosts = app.domains.map(normalise).filter(Boolean);
  const byDomain = vendors.find((v) => v.domains.some((d) => hosts.some((h) => domainMatches(h, d))));
  if (byDomain) return byDomain;
  // Fall back to the name, as whole words, so "Notion AI" matches but "Promotion" doesn't.
  const name = ` ${app.name.toLowerCase()} `;
  return vendors.find((v) => name.includes(` ${v.name.toLowerCase()} `)) ?? null;
}

export function matchPayment(payment: FoundPayment, vendors: AiVendor[] = AI_VENDORS): AiVendor | null {
  const text = payment.vendorText.toUpperCase();
  return vendors.find((v) => v.billingPatterns.some((p) => text.includes(p))) ?? null;
}
