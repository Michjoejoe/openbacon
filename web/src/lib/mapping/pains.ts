import { LIBRARY, type LibraryUseCase } from "../library";
import { departmentKey, UNIVERSAL_USE_CASES } from "../library-departments";
import type { CaptureCard } from "./types";

// The cards an employee can tap instead of writing. A blank box is the hardest part of
// answering, so the most common pains in their department come first.

export const MAX_PAINS = 5;

const fitsIndustry = (e: LibraryUseCase, industry: string | null) => e.industries === "all" || (!!industry && (e.industries as string[]).includes(industry));
const fitsTeam = (e: LibraryUseCase, team: string) => e.departments.some((d) => departmentKey(d) === departmentKey(team));

export function painsFor(team: string, industry: string | null): LibraryUseCase[] {
  const own = LIBRARY.filter((e) => fitsIndustry(e, industry) && fitsTeam(e, team));
  // Most specific first: made for this industry, then the department's everyday work.
  own.sort((a, b) => Number(b.industries !== "all") - Number(a.industries !== "all"));
  // Another department's chores only feel off, so the rest are things any office knows.
  return [...own, ...UNIVERSAL_USE_CASES].slice(0, MAX_PAINS);
}

export function cardFromPain(entry: LibraryUseCase): CaptureCard {
  const hours = (entry.hoursPerPerson[0] + entry.hoursPerPerson[1]) / 2;
  return {
    id: `lib-${entry.id}`,
    libraryId: entry.id,
    title: entry.title,
    minutesPerWeek: Math.round(hours * 60),
    whyManual: null,
    aiIdea: { text: entry.fix, hoursSavedPerWeek: hours / 2 },
  };
}
