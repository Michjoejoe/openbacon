import type { Purpose } from "../interview/purposes";
import type { InterviewLanguage, WeekTask } from "../interview/types";

// One card an employee sends. libraryId is set when they tapped a common pain instead of writing.
export type CaptureCard = WeekTask & { libraryId: string | null };

// What the employee's page knows about a round. No answers, no counts.
export type PublicRound = {
  orgName: string;
  question: string;
  purpose: Purpose;
  deadline: string;
  industry: string | null;
  language: InterviewLanguage;
  open: boolean;
  published: boolean;
  teams: string[];
};

// What everyone sees once the AI lead has shared the result.
export type PublicIdea = { title: string; description: string; mentions: number; team: string | null };
export type PublicCatalogue = { responses: number; ideas: PublicIdea[] };

export type SubmitResult = {
  teamResponses: number;
  minGroupSize: number;
  // How many others in the department said the same, by library id. Empty below minGroupSize.
  same: Record<string, number>;
  // The key to change this answer later. Null in a preview, where nothing is saved.
  editKey: string | null;
};

export type MyAnswer = { team: string; cards: CaptureCard[] };

export type TeamProgress = { name: string; people: number | null; responses: number };

export type MappingProgress = {
  responses: number;
  people: number;
  minGroupSize: number;
  teams: TeamProgress[];
};

export type MappingRound = { token: string; question: string; purpose: Purpose; deadline: string; open: boolean; published: boolean };

export type StartRoundInput = {
  purpose: Purpose;
  question: string;
  deadline: string;
  industry: string | null;
  departments: { name: string; people: number | null }[];
};

export const DEFAULT_QUESTION = "What takes too long in your week?";
export const defaultQuestion = (language: string) => (language === "da" ? "Hvad tager for lang tid i din uge?" : DEFAULT_QUESTION);
// Per purpose: lib/interview/purposes.ts (questionFor).
export const ROUND_DAYS = 14;
