import { isFix, isKind, type ChallengeKind, type Fix } from "./purposes";
import type { WeekTask } from "./types";

// The tools Claude uses to build the week map, and the pure function that applies them.
// Kept free of SDK imports so both the agent and the example conversation use it.

export const MAX_TASKS = 12;

// kind, other_teams and fix only come in a challenges round.
type ChallengeFields = { kind?: ChallengeKind | null; other_teams?: string[] | null; fix?: Fix | null };

export type ToolCall =
  | { name: "add_task"; input: { title: string; minutes_per_week: number; why_manual?: string | null } & ChallengeFields }
  | { name: "update_task"; input: { id: string; title?: string | null; minutes_per_week?: number | null; why_manual?: string | null } & ChallengeFields }
  | { name: "suggest_ai"; input: { id: string; idea: string; hours_saved_per_week: number } }
  | { name: "remove_task"; input: { id: string } }
  | { name: "finish_interview"; input: Record<string, unknown> };

export type ToolOutcome = { tasks: WeekTask[]; result: string; isError: boolean; finished: boolean };

const clampMinutes = (n: number) => Math.max(0, Math.min(Math.round(n), 60 * 60)); // at most 60 h/week
const clampHours = (n: number) => Math.max(0, Math.min(Math.round(n * 2) / 2, 60));
const cleanText = (s: string, max: number) => {
  const flat = s.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  // Cut at a word, never in the middle of one.
  const cut = flat.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max / 2)).trimEnd()}…`;
};

/** Chat replies are plain text: strip markdown the model adds anyway. */
export const plainReply = (s: string) =>
  s
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Department names a challenge involves: short strings, no duplicates, at most five. */
const teamList = (v: unknown): string[] | null =>
  Array.isArray(v) ? [...new Set(v.filter((t): t is string => typeof t === "string").map((t) => t.trim().slice(0, 80)).filter(Boolean))].slice(0, 5) : null;

const challengeFields = (raw: Record<string, unknown>): ChallengeFields => ({
  kind: isKind(raw.kind) ? raw.kind : null,
  other_teams: teamList(raw.other_teams),
  fix: isFix(raw.fix) ? raw.fix : null,
});

/** Validates a raw tool call from the model. Returns null when the shape is wrong. */
export function parseToolCall(name: string, raw: unknown): ToolCall | null {
  if (!isObject(raw)) return null;
  switch (name) {
    case "add_task": {
      const title = str(raw.title);
      const minutes = num(raw.minutes_per_week);
      if (!title?.trim() || minutes === null) return null;
      return { name, input: { title, minutes_per_week: minutes, why_manual: str(raw.why_manual), ...challengeFields(raw) } };
    }
    case "update_task": {
      const id = str(raw.id);
      if (!id) return null;
      return { name, input: { id, title: str(raw.title), minutes_per_week: num(raw.minutes_per_week), why_manual: str(raw.why_manual), ...challengeFields(raw) } };
    }
    case "suggest_ai": {
      const id = str(raw.id);
      const idea = str(raw.idea);
      const hours = num(raw.hours_saved_per_week);
      if (!id || !idea?.trim() || hours === null) return null;
      return { name, input: { id, idea, hours_saved_per_week: hours } };
    }
    case "remove_task": {
      const id = str(raw.id);
      return id ? { name, input: { id } } : null;
    }
    case "finish_interview":
      return { name, input: {} };
    default:
      return null;
  }
}

export function applyToolCall(tasks: WeekTask[], call: ToolCall, newId: () => string): ToolOutcome {
  const find = (id: string) => tasks.find((t) => t.id === id);
  const ok = (next: WeekTask[], result: string): ToolOutcome => ({ tasks: next, result, isError: false, finished: false });
  const fail = (result: string): ToolOutcome => ({ tasks, result, isError: true, finished: false });

  switch (call.name) {
    case "add_task": {
      if (tasks.length >= MAX_TASKS) return fail(`The week map is full (${MAX_TASKS} cards). Update an existing card instead.`);
      const task: WeekTask = {
        id: newId(),
        title: cleanText(call.input.title, 80),
        minutesPerWeek: clampMinutes(call.input.minutes_per_week),
        whyManual: call.input.why_manual ? cleanText(call.input.why_manual, 200) : null,
        aiIdea: null,
        ...(call.input.kind ? { kind: call.input.kind } : {}),
        ...(call.input.other_teams?.length ? { otherTeams: call.input.other_teams } : {}),
        ...(call.input.fix ? { fix: call.input.fix } : {}),
      };
      return ok([...tasks, task], `Added card ${task.id}: "${task.title}".`);
    }
    case "update_task": {
      const current = find(call.input.id);
      if (!current) return fail(`No card with id ${call.input.id}.`);
      const updated: WeekTask = {
        ...current,
        title: call.input.title ? cleanText(call.input.title, 80) : current.title,
        minutesPerWeek: call.input.minutes_per_week != null ? clampMinutes(call.input.minutes_per_week) : current.minutesPerWeek,
        whyManual: call.input.why_manual ? cleanText(call.input.why_manual, 200) : current.whyManual,
        ...(call.input.kind ? { kind: call.input.kind } : {}),
        ...(call.input.other_teams ? { otherTeams: call.input.other_teams } : {}),
        ...(call.input.fix ? { fix: call.input.fix } : {}),
      };
      return ok(tasks.map((t) => (t.id === current.id ? updated : t)), `Updated card ${current.id}.`);
    }
    case "suggest_ai": {
      const current = find(call.input.id);
      if (!current) return fail(`No card with id ${call.input.id}.`);
      const hours = Math.min(clampHours(call.input.hours_saved_per_week), current.minutesPerWeek / 60);
      const updated = { ...current, aiIdea: { text: cleanText(call.input.idea, 160), hoursSavedPerWeek: hours } };
      return ok(tasks.map((t) => (t.id === current.id ? updated : t)), `Added an AI idea to card ${current.id}.`);
    }
    case "remove_task": {
      if (!find(call.input.id)) return fail(`No card with id ${call.input.id}.`);
      return ok(tasks.filter((t) => t.id !== call.input.id), `Removed card ${call.input.id}.`);
    }
    case "finish_interview":
      return { tasks, result: "The employee now sees the summary.", isError: false, finished: true };
  }
}

export const totalHours = (tasks: WeekTask[]) => tasks.reduce((n, t) => n + t.minutesPerWeek, 0) / 60;
export const savedHours = (tasks: WeekTask[]) => tasks.reduce((n, t) => n + (t.aiIdea?.hoursSavedPerWeek ?? 0), 0);

export const formatHours = (h: number) => {
  const rounded = Math.round(h * 2) / 2;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
};

/* Steering ----------------------------------------------------------------- */

// Tapping an answer takes seconds, so about two exchanges a minute, with room before the hard stop.
export const targetTurns = (minutes: number) => Math.max(6, Math.round(minutes * 2));
export const hardStopTurns = (minutes: number) => targetTurns(minutes) + 6;

/** What a card still needs before an AI lead could act on it. */
export function cardGaps(task: WeekTask) {
  const gaps: string[] = [];
  if (!task.whyManual) gaps.push("where the information comes from and why it is still done by hand");
  if (!task.aiIdea) gaps.push("a concrete AI idea with a conservative estimate (suggest_ai)");
  return gaps;
}

/**
 * The interviewer's compass for one turn: how far along it is, what is missing and the best next
 * move. Code decides the pacing, so the conversation stays short even if the model drifts.
 */
export function interviewState(tasks: WeekTask[], turn: number, minutes: number) {
  const target = targetTurns(minutes);
  const hard = hardStopTurns(minutes);
  const solid = tasks.filter((t) => cardGaps(t).length === 0);
  const open = tasks.find((t) => cardGaps(t).length > 0);

  let next: string;
  if (turn >= hard) next = "Time is up. Summarise the cards in two or three sentences and call finish_interview in this turn. If they just said they have one more task, add it as a card first.";
  else if (turn >= target && tasks.length > 0)
    next = open
      ? `Nearly out of time. If one short question would finish "${open.title}", ask it; otherwise summarise and call finish_interview.`
      : "Time is nearly up and the cards are solid. Ask once if there is one more task worth adding; if not, summarise and call finish_interview.";
  else if (solid.length >= 3) next = "You have enough strong cards. Summarise and call finish_interview, unless they clearly want to add something.";
  else if (tasks.length === 0 && turn >= 2)
    next = "No concrete task yet. Ask for one example from last week, and offer two or three typical tasks for their department to choose from.";
  else if (open) next = `Deepen "${open.title}" before moving on. Still missing: ${cardGaps(open).join("; ")}.`;
  else if (tasks.length === 0) next = "Find the first concrete, recurring task.";
  else next = "Find the next task: ask what else takes time or feels repetitive. Don't repeat a theme you have covered.";

  const cards = tasks.length
    ? tasks.map((t) => `- ${t.id} "${t.title}", ${t.minutesPerWeek} min/week${cardGaps(t).length ? `, missing: ${cardGaps(t).join("; ")}` : ", complete"}`).join("\n")
    : "- none yet";
  const text = `Employee message ${turn} of about ${target} (hard stop at ${hard}).\nCards:\n${cards}\nBest next move: ${next}`;
  return { text, mustFinish: turn >= hard + 2, solid: solid.length };
}
