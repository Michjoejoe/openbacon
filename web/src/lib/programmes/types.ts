import type { Stage } from "../interview/profiles";
import type { ProgrammeConfig, RespondentMode, Scope } from "./config";
import type { ProgrammeNumbers } from "./progress";
import type { PulseRow } from "./pulse";

export type ProgrammeStatus = "draft" | "running" | "ended";

export type ProgrammeSummary = {
  id: string;
  name: string;
  scope: Scope;
  respondentMode: RespondentMode;
  startsOn: string;
  endsOn: string;
  status: ProgrammeStatus;
  participants: number;
  // owner: this organisation runs it. participant: this organisation takes part in someone's cluster.
  role: "owner" | "participant";
};

export type Consent = "given" | "pending" | "withdrawn";

export type Participant = {
  orgId: string;
  name: string;
  cohort: string | null;
  track: string | null;
  consent: Consent;
  contactName: string | null;
  contactEmail: string | null;
  // The admin invite for the company's contact (cluster only), until it is used.
  inviteUrl: string | null;
  // When the invitation runs out, whether anyone has used it and the only email that can. Null when it isn't known.
  invite?: { expiresAt: string | null; used: boolean; email: string | null } | null;
  // Standing links: one for the company, or one per department in employees mode.
  links: { team: string | null; url: string }[];
  // The open conversation stage and its link, if any.
  openStage: { stage: Stage; url: string } | null;
  baselineDone: boolean;
};

export type CardRow = { unit: string; stage: Stage; title: string; minutesPerWeek: number; hoursSavedPerWeek: number; isFocus: boolean; interviews: number };

/** An AI tool a participant named in a conversation, summed per tool name. */
export type ToolRow = { unit: string; stage: Stage; name: string; usedFor: string[]; users: number | null; value: string[]; minutesSavedPerWeek: number; interviews: number };

export type ProgrammeDetail = ProgrammeSummary & {
  locale: string;
  config: ProgrammeConfig;
  participantList: Participant[];
  // Participants' names by org id.
  unitNames: Record<string, string>;
  numbers: ProgrammeNumbers;
  cards: CardRow[];
  tools: ToolRow[];
  // The weekly pulse per participant and week, after the group floor.
  pulse: PulseRow[];
  minGroupSize: number;
  example: boolean;
  // The read-only link for a project group, when the owner has turned it on.
  shareUrl: string | null;
};

export type NewProgramme = {
  name: string;
  scope: Scope;
  respondentMode: RespondentMode;
  startsOn: string;
  endsOn: string;
  config: ProgrammeConfig;
};

export type NewCompany = { name: string; contactName: string; contactEmail: string; cohort: string; track: string };

/** What the respondent's page knows. No other company's data, no names. */
export type PublicProgramme = {
  key: string;
  programme: string;
  orgName: string;
  team: string | null;
  language: "da" | "en";
  respondentMode: RespondentMode;
  running: boolean;
  // The conversation that is open now, if any.
  stage: { stage: Stage; token: string } | null;
  // The weekly pulse: this week's Monday, the company's tools from the baseline to pick from,
  // and in ambassador mode whether this week is already answered.
  week: string | null;
  baselineTools: string[];
  answered: boolean;
};
