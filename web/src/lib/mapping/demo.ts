import "server-only";
import type { Coverage, Insight } from "../interview/notes";
import type { ToolUse } from "../interview/tool-use";
import type { UseCase } from "../types";
import { MIN_GROUP_SIZE } from "../privacy";
import type { CaptureCard, FollowUpBaseline, MappingRound, StartRoundInput } from "./types";

// Without Supabase the mapping stays in memory, so the whole flow can be tried on demo data.

export type DemoRound = MappingRound & {
  departments: StartRoundInput["departments"];
  industry: string | null;
  ideas: UseCase[];
  answers: { key: string; team: string; cards: CaptureCard[]; tools?: ToolUse[]; insights?: Insight[]; coverage?: Coverage }[];
  // In a follow-up: the round it follows, kept for before and after.
  previous?: DemoRound | null;
  // When it started, for the round history.
  startedOn?: string;
};

/**
 * What a follow-up may tell the interviewer about its baseline: tasks and tools that enough
 * people named, with the average time. The same rule as mapping_public in the database.
 */
export function demoBaseline(round: DemoRound): FollowUpBaseline {
  const tally = <T,>(items: { key: string; answer: string; value: T }[]) => {
    const by = new Map<string, { first: T; answers: Set<string>; values: T[] }>();
    for (const i of items) {
      const k = i.key.trim().toLowerCase();
      const g = by.get(k) ?? { first: i.value, answers: new Set<string>(), values: [] };
      g.answers.add(i.answer);
      g.values.push(i.value);
      by.set(k, g);
    }
    return [...by.values()].filter((g) => g.answers.size >= MIN_GROUP_SIZE).sort((a, b) => b.answers.size - a.answers.size);
  };
  const cards = tally(round.answers.flatMap((a) => a.cards.map((c) => ({ key: c.title, answer: a.key, value: c }))));
  const tools = tally(round.answers.flatMap((a) => (a.tools ?? []).map((t) => ({ key: t.name, answer: a.key, value: t }))));
  return {
    baselineCards: cards.slice(0, 12).map((g) => ({ title: g.first.title, minutesPerWeek: Math.round(g.values.reduce((n, c) => n + c.minutesPerWeek, 0) / g.values.length) })),
    baselineTools: tools.slice(0, 12).map((g) => ({ name: g.first.name, usedFor: g.first.usedFor ?? null })),
  };
}

// Survives hot reloads in dev.
export const memory = globalThis as unknown as { baconRound?: DemoRound | null };

export function countDemoMentions(round: DemoRound, cards: CaptureCard[], change: 1 | -1) {
  for (const c of cards) {
    const idea = round.ideas.find((u) => c.libraryId && u.id === `lib-${c.libraryId}`);
    if (idea) idea.mentions += change;
  }
}
