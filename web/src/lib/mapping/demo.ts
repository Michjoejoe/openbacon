import "server-only";
import type { UseCase } from "../types";
import type { CaptureCard, MappingRound, StartRoundInput } from "./types";

// Without Supabase the mapping stays in memory, so the whole flow can be tried on demo data.

export type DemoRound = MappingRound & {
  departments: StartRoundInput["departments"];
  industry: string | null;
  ideas: UseCase[];
  answers: { key: string; team: string; cards: CaptureCard[] }[];
};

// Survives hot reloads in dev.
export const memory = globalThis as unknown as { baconRound?: DemoRound | null };

export function countDemoMentions(round: DemoRound, cards: CaptureCard[], change: 1 | -1) {
  for (const c of cards) {
    const idea = round.ideas.find((u) => c.libraryId && u.id === `lib-${c.libraryId}`);
    if (idea) idea.mentions += change;
  }
}
