// Shared between the interview page (client) and the interview API (server).

import type { ChallengeKind, Fix, Purpose } from "./purposes";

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
};

export type TurnRequest = {
  config: InterviewConfig;
  // The conversation so far in Messages API shape, kept by the browser and sent back
  // unchanged each turn (thinking blocks must be passed back as they came).
  messages: unknown[];
  tasks: WeekTask[];
  userText: string;
};

export type TurnResponse = {
  reply: string;
  messages: unknown[];
  tasks: WeekTask[];
  finished: boolean;
  // Short answers the employee can tap instead of typing. Empty when there's nothing to choose.
  choices: string[];
  // True when no API key is set and the built-in example conversation answered.
  usedExample: boolean;
};
