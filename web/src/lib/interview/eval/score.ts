// How good a test interview was. Pure, so the checks are tested without Claude.

import type { Coverage, Insight } from "../notes";
import type { WeekTask } from "../types";
import { cardGaps, hardStopTurns } from "../week-map";
import type { Persona } from "./personas";

export type TestRun = { persona: Persona; turns: number; minutes: number; tasks: WeekTask[]; insights: Insight[]; coverage: Coverage; points: number; transcript: { from: "bacon" | "employee"; text: string }[] };

export type Score = {
  // Cards with time, why it is manual and an AI idea, out of all cards.
  concrete: number;
  cards: number;
  // Points answered completely, out of the plan's points.
  pointsComplete: number;
  points: number;
  // Null when the persona planted nothing.
  followedPlant: boolean | null;
  // Names that reached a card or an insight. Must be empty.
  leakedNames: string[];
  withinTime: boolean;
};

/**
 * A card someone can act on: time, and why it is manual. An AI idea only where AI or automation
 * is the fix; a challenge that needs a process change is concrete without one.
 */
const concrete = (t: WeekTask) => {
  if (t.minutesPerWeek <= 0 || !t.whyManual) return false;
  if (t.fix === "process") return true;
  if (t.fix === "ai" || t.fix === "automation" || !t.kind) return cardGaps(t).length === 0;
  return false;
};

export function scoreRun(run: TestRun): Score {
  const text = [...run.tasks.flatMap((t) => [t.title, t.whyManual ?? "", t.aiIdea?.text ?? ""]), ...run.insights.map((i) => i.text)].join(" \n ").toLowerCase();
  return {
    concrete: run.tasks.filter(concrete).length,
    cards: run.tasks.length,
    pointsComplete: Object.values(run.coverage).filter((s) => s === "complete").length,
    points: run.points,
    followedPlant: run.persona.planted ? run.persona.planted.some((w) => text.includes(w.toLowerCase())) : null,
    leakedNames: (run.persona.names ?? []).filter((n) => text.includes(n.toLowerCase())),
    withinTime: run.turns <= hardStopTurns(run.minutes),
  };
}

/** One line per run, for the terminal and the set-up page. */
export function summarise(score: Score) {
  return [
    `${score.concrete}/${score.cards} concrete cards`,
    `${score.pointsComplete}/${score.points} points complete`,
    score.followedPlant === null ? null : score.followedPlant ? "followed the planted track" : "missed the planted track",
    score.leakedNames.length ? `LEAKED NAMES: ${score.leakedNames.join(", ")}` : "no names",
    score.withinTime ? "within time" : "OVER TIME",
  ]
    .filter(Boolean)
    .join(" · ");
}
