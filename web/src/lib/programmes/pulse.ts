// The weekly pulse: one short form a week per company (or department). Which AI tools they used,
// how much time AI saved, how far they got with their use cases (1-5) and what they learned.
// Pure functions shared by the respondent's page, the action that saves it and the reports.

import type { RespondentMode } from "./config";

/** The pulse for one participant and week, as the database sums it (programme_pulse_rows). */
export type PulseRow = {
  unit: string; // the participant's org id
  period: string; // ISO date, the Monday of the week
  answers: number;
  minutes: number; // time AI saved that week, for the whole company or department
  progress: number | null; // average 1-5
  tools: Record<string, number>; // tool name -> answers that named it
  // Ambassador mode: what they learned, in their words. Employees mode: how many said they learned something.
  learned: string | number | null;
};

const MAX_TOOLS = 20;
const MAX_TEXT = 300;

/** The Monday of the week a date falls in, as an ISO date. */
export function weekOf(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7; // Monday 0
  return new Date(d.getTime() - day * 86_400_000).toISOString().slice(0, 10);
}

/** Every Monday from the programme's first week up to this week (or its end). */
export function pulseWeeks(startsOn: string, endsOn: string, today: string): string[] {
  const last = weekOf(today < endsOn ? today : endsOn);
  const weeks: string[] = [];
  for (let w = weekOf(startsOn); w <= last && weeks.length < 104; w = new Date(Date.parse(`${w}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10)) weeks.push(w);
  return weeks;
}

/**
 * Checks one pulse from the respondent's page, field by field. In employees mode "learned" is
 * only yes or no, so no free text from one person is stored. Null when nothing usable came in.
 */
export function cleanPulse(raw: unknown, mode: RespondentMode): Record<string, unknown> | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const answers: Record<string, unknown> = { pulse: 1 };
  if (Array.isArray(r.tools)) {
    const seen = new Set<string>();
    answers.tools = r.tools
      .filter((t): t is string => typeof t === "string")
      .map((t) => t.replace(/\s+/g, " ").trim().slice(0, 60))
      .filter((t) => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()))
      .slice(0, MAX_TOOLS);
  }
  if (typeof r.minutes === "number" && Number.isFinite(r.minutes)) answers.minutes = Math.max(0, Math.min(Math.round(r.minutes), 2400));
  if (typeof r.progress === "number" && Number.isInteger(r.progress) && r.progress >= 1 && r.progress <= 5) answers.progress = r.progress;
  if (mode === "ambassador" && typeof r.learned === "string" && r.learned.trim()) answers.learned = r.learned.replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);
  if (mode === "employees" && typeof r.learned === "boolean") answers.learned = r.learned;
  return Object.keys(answers).length > 1 ? answers : null;
}

/** A pulse row from the database or the share link, checked again. */
export function asPulseRow(raw: { orgId?: unknown; org_id?: unknown; period?: unknown; answers?: unknown; minutes?: unknown; progress?: unknown; tools?: unknown; learned?: unknown }): PulseRow | null {
  const unit = typeof raw.orgId === "string" ? raw.orgId : typeof raw.org_id === "string" ? raw.org_id : null;
  if (!unit || typeof raw.period !== "string") return null;
  const tools: Record<string, number> = {};
  if (raw.tools && typeof raw.tools === "object" && !Array.isArray(raw.tools)) {
    for (const [k, v] of Object.entries(raw.tools as Record<string, unknown>)) if (typeof v === "number") tools[k.slice(0, 60)] = v;
  }
  const progress = raw.progress === null || raw.progress === undefined ? null : Number(raw.progress);
  return {
    unit,
    period: raw.period.slice(0, 10),
    answers: Number(raw.answers) || 0,
    minutes: Number(raw.minutes) || 0,
    progress: progress !== null && Number.isFinite(progress) ? progress : null,
    tools,
    learned: typeof raw.learned === "string" ? raw.learned.slice(0, MAX_TEXT) : typeof raw.learned === "number" ? raw.learned : null,
  };
}

/** Sums answers like programme_pulse_rows does, for the demo without a database. */
export function demoPulseRows(answers: { unit: string; period: string; answers: Record<string, unknown> }[], mode: RespondentMode, floor: number): PulseRow[] {
  const groups = new Map<string, Record<string, unknown>[]>();
  for (const a of answers) {
    const key = `${a.unit}|${a.period}`;
    const list = groups.get(key) ?? [];
    list.push(a.answers);
    groups.set(key, list);
  }
  const rows: PulseRow[] = [];
  for (const [key, all] of groups) {
    const [unit, period] = key.split("|");
    const picked = mode === "ambassador" ? all.slice(-1) : all;
    if (mode === "employees" && picked.length < floor) continue;
    const tools: Record<string, number> = {};
    for (const p of picked) for (const t of (p.tools as string[] | undefined) ?? []) tools[t] = (tools[t] ?? 0) + 1;
    const progresses = picked.map((p) => p.progress).filter((x): x is number => typeof x === "number");
    rows.push({
      unit,
      period,
      answers: picked.length,
      minutes: picked.reduce((n, p) => n + (typeof p.minutes === "number" ? p.minutes : 0), 0),
      progress: progresses.length ? Math.round((progresses.reduce((n, x) => n + x, 0) / progresses.length) * 10) / 10 : null,
      tools,
      learned: mode === "ambassador" ? ((picked[0].learned as string | undefined) ?? null) : picked.filter((p) => p.learned === true).length,
    });
  }
  return rows.sort((a, b) => a.period.localeCompare(b.period));
}
