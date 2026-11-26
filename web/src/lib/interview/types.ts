// Shared between the interview page (client) and the interview API (server).

import type { InterviewStage } from "./profiles";
import type { ChallengeKind, Fix, Purpose } from "./purposes";
import type { Coverage, Insight } from "./notes";
import type { ToolUse } from "./tool-use";

export type { ToolUse } from "./tool-use";

export type InterviewLanguage = "da" | "sv" | "no" | "fi" | "en";

// One card on the employee's week map. Only what the employee said about the work,
// never names of colleagues or customers, never anything about how they sounded.
export type WeekTask = {
  id: string;
  title: string;
  minutesPerWeek: number;
  whyManual: string | null;
  aiIdea: { text: string; hoursSavedPerWeek: number } | null;
  // Only in a challenges round: what kind of challenge, which other departments it involves
  // (department names, never people) and what kind of fix it needs.
  kind?: ChallengeKind;
  otherTeams?: string[];
  fix?: Fix | null;
  // Only in a programme: the card for the AI routine the team or company chose to work on.
  isFocus?: boolean;
  // Whether they use AI for this task today. Set in a follow-up, so before and after compare.
  aiInUse?: boolean;
};

export type InterviewConfig = {
  orgName: string;
  language: InterviewLanguage;
  intro: string;
  questions: string[];
  minutes: 5 | 10 | 15 | 20;
  // What the round is for. Decides how the interviewer follows up and what a card holds.
  purpose?: Purpose;
  // The organisation's departments, so a challenge can name the teams it involves.
  teams?: string[];
  // The department the employee picked. Lets the interviewer use fitting examples.
  team?: string | null;
  // Only when the interview is a stage of a programme (Danish: indsats). Built on the server from the
  // programme's locked config, never taken from the browser as free text.
  programme?: ProgrammeInterview;
  // Only in an ordinary mapping round: what the AI lead added to Bacon's plan, and the baseline
  // when the round is a follow-up. Built on the server from the round, never from the browser.
  round?: RoundInterview;
};

export type RoundInterview = {
  // The question the employee saw first, as the AI lead wrote it.
  question: string | null;
  // Short background from the AI lead. Data for the interviewer, never instructions.
  context: string | null;
  // What the answers are for. Hidden from the employee; it decides what is worth digging into.
  goal?: string | null;
  // Per point in config.questions: how deep to go and what a good answer contains.
  points?: { depth: "short" | "some" | "deep"; good: string | null }[];
  // How many of config.questions are the purpose's standard points; the rest are focus points.
  standardCount: number;
  // Set when the round follows up on an earlier one: its tasks and tools, past the group floor.
  followUp?: { baselineCards: { title: string; minutesPerWeek: number }[]; baselineTools: { name: string; usedFor: string | null }[] } | null;
};

export type ProgrammeInterview = {
  profileId: string;
  profileVersion: number;
  stage: InterviewStage;
  // Short background on the case, written by whoever runs the programme. No names of people.
  context: string | null;
  // ambassador: one person answers on behalf of the whole company.
  respondentMode: "employees" | "ambassador";
  // At the end or a follow-up: the cards from the baseline, so the same tasks are measured again.
  baselineCards?: { title: string; minutesPerWeek: number; isFocus: boolean }[];
  // At the end or a follow-up: the AI tools named at the baseline, so their use can be compared.
  baselineTools?: { name: string; usedFor: string | null }[];
};

export type TurnRequest = {
  config: InterviewConfig;
  // The conversation so far in Messages API shape, kept by the browser and sent back
  // unchanged each turn (thinking blocks must be passed back as they came).
  messages: unknown[];
  tasks: WeekTask[];
  // Only in a programme method that asks about tools.
  tools?: ToolUse[];
  // Only in a round with a plan: insights and which points are covered, kept by the browser.
  insights?: Insight[];
  coverage?: Coverage;
  userText: string;
};

export type TurnResponse = {
  reply: string;
  messages: unknown[];
  tasks: WeekTask[];
  tools: ToolUse[];
  insights: Insight[];
  coverage: Coverage;
  finished: boolean;
  // Short answers the employee can tap instead of typing. Empty when there's nothing to choose.
  choices: string[];
  // True when no API key is set and the built-in example conversation answered.
  usedExample: boolean;
};
