import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { MODELS } from "./models";
import { BUILDERS, DATA_LOCATIONS, normalizeBrief, type Brief } from "./use-case-brief";
import { CLAUDE_MODEL } from "./claude";
import { languageName } from "./interview/copy";
import type { InterviewLanguage } from "./interview/types";

// Bacon drafts a use case brief from what people said in the mapping. The AI lead then reads,
// edits and confirms each section. Opus, because the brief is what a pilot is decided on.

export type BriefInput = {
  orgName: string;
  industry: string | null;
  employees: number | null;
  title: string;
  description: string;
  team: string;
  teamHeadcount: number | null;
  estHoursPerYear: number;
  mentions: number;
  answersInTeam: number;
  // The cards behind the use case, without anything about who said them.
  findings: { task: string; minutesPerWeek: number; idea: string | null }[];
  // The organisation's language. Briefs are shared by everyone there, so it decides.
  language?: InterviewLanguage;
};

const str = (description: string) => ({ type: "string", description });
const num = (description: string) => ({ type: "number", description });

const BRIEF_SCHEMA = {
  type: "object",
  properties: {
    pain: {
      type: "object",
      properties: {
        who: str("Role and team, e.g. 'Sellers in Sales'. Never names."),
        task: str("What people do today, concretely, in one or two sentences."),
        hoursPerWeek: num("Hours a week for the whole team, from the evidence."),
        people: num("How many people do this task."),
        whyManual: str("Why it is still done by hand, from the answers. Say 'Not clear from the answers' if unknown."),
      },
      required: ["who", "task", "hoursPerWeek", "people", "whyManual"],
      additionalProperties: false,
    },
    fix: {
      type: "object",
      properties: {
        summary: str("One sentence: the result for the people, not the technology."),
        steps: str("3 to 5 short steps, one per line, from trigger to the checked result."),
        humanCheck: str("Who checks the result before it counts, and when."),
        mustNotTouch: str("What the solution must never change or send on its own."),
      },
      required: ["summary", "steps", "humanCheck", "mustNotTouch"],
      additionalProperties: false,
    },
    build: {
      type: "object",
      properties: {
        builder: { type: "string", enum: BUILDERS },
        systems: str("The systems and data it needs, from the answers."),
        model: { type: "string", enum: MODELS.map((m) => m.id) },
        dataLocation: { type: "string", enum: DATA_LOCATIONS },
        buildDays: num("Realistic days to build a first pilot version."),
      },
      required: ["builder", "systems", "model", "dataLocation", "buildDays"],
      additionalProperties: false,
    },
    cost: {
      type: "object",
      properties: {
        runsPerMonth: num("How often it runs a month for the whole team."),
        inputTokens: num("Tokens in per run."),
        outputTokens: num("Tokens out per run."),
        otherMonthlyDkk: num("Other monthly costs in DKK, such as licences or transcription. 0 if none."),
        hourlyCostDkk: num("Cost of an hour of work in DKK, including overhead. Use 400 unless the context says otherwise."),
        hoursSavedShare: num("Percent of the task time it realistically takes away, 0 to 90. Conservative."),
      },
      required: ["runsPerMonth", "inputTokens", "outputTokens", "otherMonthlyDkk", "hourlyCostDkk", "hoursSavedShare"],
      additionalProperties: false,
    },
    risk: {
      type: "object",
      properties: {
        riskClass: { type: "string", enum: ["minimal", "art50", "high_risk", "prohibited"] },
        personalData: { type: "string", enum: ["yes", "no"] },
        disclosure: str("Who must be told AI is involved, or 'Nobody outside the team' if no one."),
      },
      required: ["riskClass", "personalData", "disclosure"],
      additionalProperties: false,
    },
    pilot: {
      type: "object",
      properties: { successMetric: str("One measurable sentence: what must be true after four weeks.") },
      required: ["successMetric"],
      additionalProperties: false,
    },
  },
  required: ["pain", "fix", "build", "cost", "risk", "pilot"],
  additionalProperties: false,
} as const;

export const briefSystem = (language: InterviewLanguage) => `You write the brief for an AI use case at a Nordic company with 50 to 500 employees. An AI lead reads it to decide whether to run a four-week pilot, then edits and confirms each section. Write in ${languageName[language]}, plainly, like a colleague: short sentences, no jargon, no hype. Keep every value that the schema lists as a fixed choice (builder, model, dataLocation, riskClass and similar) exactly as listed, in English; only the free text is in ${languageName[language]}.

Use only the evidence you are given. When something isn't in the answers, make a careful, conservative assumption and keep it modest. Never invent quotes, names, customers or numbers that contradict the evidence.

Time: the team spends about est_hours_per_year / 46 hours a week on this. Use the cards' minutes per week as a cross-check.

Choosing how to build it:
- If a tool people already have can do it with a saved prompt, choose "Claude or ChatGPT project". It's the cheapest pilot.
- Use Power Automate or Copilot Studio when the work lives in Microsoft 365. Use n8n or Make to connect other systems. Use Lovable for a small internal app. Use Claude Code only when real code is needed. Use "Bought tool" when a product already does this well.
- Model: Haiku for high-volume, simple steps. Sonnet for most reading and writing. Opus only for hard reasoning. "licence" when it runs inside a bought tool such as Microsoft 365 Copilot.
- dataLocation: "EU" when it can run on EU infrastructure, "EU (Microsoft 365)" inside an EU Microsoft tenant, "Outside the EU" only if unavoidable.

Cost: estimate runs per month for the whole team, and tokens per run. About 750 words is 1,000 tokens. Keep hoursSavedShare conservative: usually 30 to 60, lower when checking the result takes effort.

Risk under the EU AI Act:
- Decisions about people (hiring, screening candidates, rating performance, monitoring staff) are high_risk, and a human must decide.
- Emotion recognition at work is prohibited. Never propose it.
- A chatbot or AI-generated content that people outside the company see is art50: they must be told it's AI.
- Otherwise minimal. personalData is "yes" when the work touches information about identifiable people.

The success metric must be measurable after four weeks, for example "Call notes take under 5 minutes, and 8 of 10 need no edits".`;

export async function writeBrief(input: BriefInput, client = new Anthropic()): Promise<Brief> {
  const evidence = {
    company: { name: input.orgName, industry: input.industry, employees: input.employees },
    use_case: { title: input.title, description: input.description, team: input.team, team_headcount: input.teamHeadcount },
    est_hours_per_year: input.estHoursPerYear,
    people_who_mentioned_it: `${input.mentions} of ${input.answersInTeam} answers in ${input.team}`,
    cards: input.findings.slice(0, 40).map((f) => ({ task: f.task, minutes_per_week: f.minutesPerWeek, ai_idea: f.idea })),
  };
  const response = await client.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 16000,
    output_config: { effort: "low", format: { type: "json_schema", schema: BRIEF_SCHEMA } },
    system: [{ type: "text", text: briefSystem(input.language ?? "en"), cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: `Write the brief from this evidence:\n\n<evidence>\n${JSON.stringify(evidence, null, 2)}\n</evidence>` }],
  });
  if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") throw new Error(`Brief stopped: ${response.stop_reason}`);
  const textBlock = response.content.find((b): b is Anthropic.TextBlock => b.type === "text");
  if (!textBlock) throw new Error("No brief in the response");
  return normalizeBrief(JSON.parse(textBlock.text));
}
