// Where each company is in a programme, and what the one running it should do next. A company is
// always on one step. Pure functions, so the page, the tests and later MCP count the same way.

import type { Stage } from "../interview/profiles";
import type { UnitNumbers } from "./progress";
import type { Participant, ProgrammeDetail } from "./types";

export type PersonStep = "consent" | "withdrawn" | "baseline" | "pulse" | "end" | "completed";
export const PERSON_STEPS: PersonStep[] = ["consent", "baseline", "pulse", "end", "completed", "withdrawn"];

/** The step a company is waiting on. "completed" has the end measurement. */
export function personStep(person: Pick<Participant, "consent" | "baselineDone">, unit: UnitNumbers | undefined): PersonStep {
  if (person.consent === "pending") return "consent";
  if (person.consent === "withdrawn") return "withdrawn";
  if (unit?.endDone) return "completed";
  if (!unit?.baselineDone && !person.baselineDone) return "baseline";
  return unit?.weeks.length ? "end" : "pulse";
}

export type ProgrammeStepId = "recruit" | "consent" | "baseline" | "pulse" | "end";
export type ProgrammeStep = { id: ProgrammeStepId; done: number; of: number; state: "done" | "current" | "upcoming" };

const unitOf = (p: Pick<ProgrammeDetail, "numbers">, orgId: string) => p.numbers.units.find((u) => u.unit === orgId);

/** The staircase: how many are through each step, and the first step that isn't finished. */
export function programmeSteps(p: Pick<ProgrammeDetail, "scope" | "participantList" | "numbers" | "config">): { steps: ProgrammeStep[]; completed: number; target: number | null } {
  const people = p.participantList.filter((x) => x.consent !== "withdrawn");
  const target = p.scope === "cluster" ? p.config.target : null;
  const given = people.filter((x) => x.consent === "given");
  const based = given.filter((x) => x.baselineDone || unitOf(p, x.orgId)?.baselineDone);
  const pulsing = based.filter((x) => (unitOf(p, x.orgId)?.weeks.length ?? 0) > 0);
  const ended = given.filter((x) => unitOf(p, x.orgId)?.endDone);

  const raw: Omit<ProgrammeStep, "state">[] = [
    ...(p.scope === "cluster"
      ? ([
          { id: "recruit", done: people.length, of: Math.max(target ?? 0, people.length, 1) },
          { id: "consent", done: given.length, of: people.length },
        ] as const)
      : []),
    { id: "baseline", done: based.length, of: given.length },
    { id: "pulse", done: pulsing.length, of: based.length },
    { id: "end", done: ended.length, of: based.length },
  ];
  // Nobody to count yet is not the same as finished.
  const finished = (s: (typeof raw)[number]) => s.of > 0 && s.done >= s.of;
  const current = raw.findIndex((s) => !finished(s));
  return { steps: raw.map((s, i) => ({ ...s, state: finished(s) ? "done" : i === current ? "current" : "upcoming" })), completed: ended.length, target };
}

/**
 * Whether a conversation can be opened for a company now. Opening closes the one that is open and
 * starts over, so a company that has finished it, or has it open, is never opened again.
 */
export function canOpen(stage: Stage, person: Pick<Participant, "consent" | "baselineDone" | "openStage">, unit: UnitNumbers | undefined): boolean {
  if (person.consent === "withdrawn" || person.openStage?.stage === stage) return false;
  const baselineDone = person.baselineDone || !!unit?.baselineDone;
  if (stage === "baseline") return !baselineDone && !unit?.endDone;
  if (stage === "end") return baselineDone && !unit?.endDone;
  return !!unit?.endDone;
}

/** The companies a stage would open for, optionally only one team (hold). */
export function eligible(p: Pick<ProgrammeDetail, "participantList" | "numbers">, stage: Stage, cohort?: string | null): string[] {
  return p.participantList.filter((x) => (cohort == null || x.cohort === cohort) && canOpen(stage, x, unitOf(p, x.orgId))).map((x) => x.orgId);
}

/** The teams (hold) in a programme, in name order. */
export const cohorts = (people: Pick<Participant, "cohort">[]) => [...new Set(people.flatMap((x) => (x.cohort ? [x.cohort] : [])))].sort((a, b) => a.localeCompare(b, "da", { numeric: true }));
