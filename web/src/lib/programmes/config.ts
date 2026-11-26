// A programme's settings (programmes.config). Validated here before it is saved and again when
// it is read, so a bad row can never reach the interviewer. Settings are data: they add a case
// context and a question, but can never change the interviewer's hard rules. Older rows also
// hold check-in fields and a cadence; those are ignored now that a programme is conversations only.

import { getProfile, type Profile } from "../interview/profiles";

export type Scope = "single" | "cluster";
export type RespondentMode = "employees" | "ambassador";

export type ProgrammeConfig = {
  profile: { id: string; version: number };
  // Background for the interviewer, e.g. "Tourism SMEs; goal is one AI routine before peak season".
  context: string | null;
  // The first question people see at the baseline. Null keeps the purpose's own question.
  question: string | null;
  // Follow-ups after the end, in weeks, e.g. [13, 26].
  followupAfterWeeks: number[];
  // Cluster only: how many companies must complete the programme. Null when there is no such goal.
  target: number | null;
};

const MAX_CONTEXT = 600;
const MAX_QUESTION = 200;

/** A programme's starting settings from a profile. */
export function defaultConfig(profile: Profile): ProgrammeConfig {
  return { profile: { id: profile.id, version: profile.version }, context: null, question: null, followupAfterWeeks: [13, 26], target: null };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const flat = v.replace(/\s+/g, " ").trim();
  return flat ? flat.slice(0, max) : null;
};

/** Returns the config, or null when it is not valid. Unknown keys are dropped. */
export function parseConfig(raw: unknown): ProgrammeConfig | null {
  if (!isObject(raw) || !isObject(raw.profile)) return null;
  const { id, version } = raw.profile;
  if (typeof id !== "string" || typeof version !== "number" || !getProfile(id, version)) return null;

  const followupAfterWeeks = Array.isArray(raw.followupAfterWeeks)
    ? [...new Set(raw.followupAfterWeeks.filter((w): w is number => Number.isInteger(w) && w >= 1 && w <= 104))].sort((a, b) => a - b).slice(0, 4)
    : [];

  const target = Number.isInteger(raw.target) && (raw.target as number) >= 1 && (raw.target as number) <= 1000 ? (raw.target as number) : null;

  return { profile: { id, version }, context: text(raw.context, MAX_CONTEXT), question: text(raw.question, MAX_QUESTION), followupAfterWeeks, target };
}
