// What a programme shows. The baseline says where each company is now: which AI tools they use,
// how many, what for and what value they see; which standard tasks take a lot of time; and the
// time AI is expected to save per week on those tasks. The weekly pulse then says whether they
// move: tools used, time saved, progress on the use cases and what they learned. Pure functions,
// so the app, the share page and later MCP all count the same way.

import type { PulseRow } from "./pulse";
import type { CardRow, ToolRow } from "./types";

export type UnitNumbers = {
  unit: string; // the participant's org id
  baselineDone: boolean;
  endDone: boolean;
  // Tools named at the baseline.
  tools: ToolRow[];
  // Minutes a week the baseline's tasks take, and how many of them have an AI idea.
  taskMinutesPerWeek: number;
  useCases: number;
  // Minutes a week AI is expected to save on the baseline's tasks.
  expectedSavedPerWeek: number;
  // The weekly pulse, oldest first, and what it adds up to.
  weeks: PulseRow[];
  savedMinutes: number;
  latestProgress: number | null;
  // Tools named in the latest pulse, and those not named at the baseline.
  toolsNow: string[];
  newTools: string[];
};

/** The whole programme in one week of the pulse. */
export type WeekNumbers = { period: string; answered: number; minutes: number; tools: number; progress: number | null };

export type ToolAcross = { name: string; companies: number; users: number | null; usedFor: string[]; value: string[] };

export type ProgrammeNumbers = {
  units: UnitNumbers[];
  expectedSavedPerWeek: number;
  // The hour counter: time saved in total, from the weekly pulse.
  savedMinutes: number;
  weeks: WeekNumbers[];
  useCases: number;
  // Distinct AI tools across the baseline and the pulse.
  toolCount: number;
  // Distinct AI tools across the participants shown, most used first.
  tools: ToolAcross[];
  baselineDone: number;
  shownUnits: number;
};

const key = (s: string) => s.trim().toLowerCase();

export function programmeNumbers(input: { units: string[]; cards: CardRow[]; tools: ToolRow[]; pulse?: PulseRow[]; weeks?: string[] }): ProgrammeNumbers {
  const pulse = input.pulse ?? [];
  const units = input.units.map((unit): UnitNumbers => {
    const baseline = input.cards.filter((c) => c.unit === unit && c.stage === "baseline");
    const tools = input.tools.filter((t) => t.unit === unit && t.stage === "baseline");
    const weeks = pulse.filter((w) => w.unit === unit).sort((a, b) => a.period.localeCompare(b.period));
    const latest = weeks[weeks.length - 1];
    const toolsNow = latest ? Object.keys(latest.tools) : [];
    const known = new Set(tools.map((t) => key(t.name)));
    return {
      weeks,
      savedMinutes: weeks.reduce((n, w) => n + w.minutes, 0),
      latestProgress: [...weeks].reverse().find((w) => w.progress !== null)?.progress ?? null,
      toolsNow,
      newTools: [...new Set(weeks.flatMap((w) => Object.keys(w.tools)))].filter((t) => !known.has(key(t))),
      unit,
      baselineDone: baseline.length > 0 || tools.length > 0,
      endDone: input.cards.some((c) => c.unit === unit && c.stage === "end") || input.tools.some((t) => t.unit === unit && t.stage === "end"),
      tools,
      taskMinutesPerWeek: baseline.reduce((n, c) => n + c.minutesPerWeek, 0),
      useCases: baseline.filter((c) => c.hoursSavedPerWeek > 0).length,
      expectedSavedPerWeek: Math.round(baseline.reduce((n, c) => n + c.hoursSavedPerWeek * 60, 0)),
    };
  });

  const byName = new Map<string, ToolAcross>();
  for (const u of units) {
    for (const t of u.tools) {
      const k = key(t.name);
      const seen = byName.get(k) ?? { name: t.name, companies: 0, users: null, usedFor: [], value: [] };
      seen.companies += 1;
      if (t.users !== null) seen.users = (seen.users ?? 0) + t.users;
      for (const x of t.usedFor) if (!seen.usedFor.includes(x) && seen.usedFor.length < 3) seen.usedFor.push(x);
      for (const x of t.value) if (!seen.value.includes(x) && seen.value.length < 3) seen.value.push(x);
      byName.set(k, seen);
    }
  }

  const shown = new Set(input.units);
  const shownPulse = pulse.filter((w) => shown.has(w.unit));
  const periods = input.weeks ?? [...new Set(shownPulse.map((w) => w.period))].sort();
  const weeks = periods.map((period): WeekNumbers => {
    const rows = shownPulse.filter((w) => w.period === period);
    const progress = rows.filter((w) => w.progress !== null);
    return {
      period,
      answered: rows.length,
      minutes: rows.reduce((n, w) => n + w.minutes, 0),
      tools: new Set(rows.flatMap((w) => Object.keys(w.tools).map(key))).size,
      progress: progress.length ? Math.round((progress.reduce((n, w) => n + (w.progress ?? 0), 0) / progress.length) * 10) / 10 : null,
    };
  });
  const allTools = new Set([...byName.keys(), ...shownPulse.flatMap((w) => Object.keys(w.tools).map(key))]);

  return {
    units,
    expectedSavedPerWeek: units.reduce((n, u) => n + u.expectedSavedPerWeek, 0),
    savedMinutes: units.reduce((n, u) => n + u.savedMinutes, 0),
    weeks,
    useCases: units.reduce((n, u) => n + u.useCases, 0),
    toolCount: allTools.size,
    tools: [...byName.values()].sort((a, b) => b.companies - a.companies || (b.users ?? 0) - (a.users ?? 0) || a.name.localeCompare(b.name)),
    baselineDone: units.filter((u) => u.baselineDone).length,
    shownUnits: units.length,
  };
}

/** Before and after on the same tasks: the baseline against the end (or a follow-up). */
export function beforeAfter(before: { title: string; minutesPerWeek: number }[], after: { title: string; minutesPerWeek: number }[]) {
  return before.map((b) => {
    const a = after.find((x) => key(x.title) === key(b.title));
    return { title: b.title, before: b.minutesPerWeek, after: a ? a.minutesPerWeek : null, change: a ? a.minutesPerWeek - b.minutesPerWeek : null };
  });
}
