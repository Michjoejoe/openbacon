import type { UseCase } from "../types";
import type { MappingProgress } from "./types";

export const ACROSS_COMPANY = "Across the company";

/**
 * What may be shown of a round so far. Nothing people wrote appears before minGroupSize
 * answers in total, and a department's name only appears once it has that many itself,
 * so a small team's idea can't be traced back to the person who wrote it.
 * Library suggestions are Bacon's own, not anyone's answer, so they are always shown.
 */
export function visibleCatalogue(ideas: UseCase[], progress: MappingProgress): UseCase[] {
  const open = progress.responses >= progress.minGroupSize;
  const big = new Set(progress.teams.filter((t) => t.responses >= progress.minGroupSize).map((t) => t.name));
  return ideas.flatMap((idea) => {
    if (idea.origin === "library") return [open ? idea : { ...idea, mentions: 0, interviewsInTeam: 0 }];
    if (idea.origin !== "typed") return [idea];
    if (!open) return [];
    return [big.has(idea.team) ? idea : { ...idea, team: ACROSS_COMPANY }];
  });
}

export type GroupableFinding = { id: string; task: string; team: string; minutesPerWeek: number; suggestion: string | null };
export type FindingGroup = { title: string; existingTitle?: string | null; description: string; team: string; findingIds: string[]; hoursPerYear: number };

// Share of the time a task takes that an idea is assumed to save, until a pilot measures it.
const SAVED_SHARE = 0.5;
const WEEKS = 46;

export const hoursPerYear = (minutesPerWeek: number[]) =>
  Math.round((minutesPerWeek.reduce((n, m) => n + m, 0) / 60) * WEEKS * SAVED_SHARE);

export const normTitle = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** The plain grouping: same title means the same idea. Used without Claude, and as its safety net. */
export function groupByTitle(findings: GroupableFinding[]): FindingGroup[] {
  const groups = new Map<string, GroupableFinding[]>();
  for (const f of findings) groups.set(normTitle(f.task), [...(groups.get(normTitle(f.task)) ?? []), f]);
  return [...groups.values()].map((list) => ({
    title: list[0].task,
    description: list.find((f) => f.suggestion)?.suggestion ?? list[0].task,
    team: mostCommon(list.map((f) => f.team)),
    findingIds: list.map((f) => f.id),
    hoursPerYear: hoursPerYear(list.map((f) => f.minutesPerWeek)),
  }));
}

export function mostCommon(values: string[]) {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ACROSS_COMPANY;
}
