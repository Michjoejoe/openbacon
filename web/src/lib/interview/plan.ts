// The interview plan of a mapping round: what the answers are for (the goal, never shown to
// employees), how long the interview is, and the points to cover. Each point has a depth and what
// a good answer contains. The purpose's standard points are always there; the AI lead can change
// their depth but not their text, and add up to five of their own. Pure functions, so the set-up
// page, the API and the tests agree on the limits.

import { suggestFor } from "../library";
import { inLanguage } from "../library-da";
import { localise } from "./defaults";
import { INTROS, THEMES, type Purpose } from "./purposes";
import type { InterviewConfig, RoundInterview } from "./types";
import type { PublicRound } from "../mapping/types";

export type Minutes = 5 | 10 | 15 | 20;
/** short: one question. some: up to two follow-ups. deep: until a good answer, at most five. */
export type Depth = "short" | "some" | "deep";
export type Point = { text: string; depth: Depth; good: string | null; standard: boolean };
export type RoundPlan = { minutes: Minutes; points: Point[]; goal: string | null; context: string | null };

/** The lengths the AI lead can pick: short, standard and thorough. */
export const LENGTHS = [5, 10, 20] as const satisfies readonly Minutes[];
export const DEPTHS: Depth[] = ["short", "some", "deep"];
export const DEFAULT_MINUTES: Minutes = 10;
export const MAX_FOCUS = 5;
export const MAX_POINTS = 8;
export const FOCUS_CHARS = 120;
export const GOOD_CHARS = 160;
export const GOAL_CHARS = 300;
export const CONTEXT_CHARS = 600;

export const isMinutes = (v: unknown): v is Minutes => v === 5 || v === 10 || v === 15 || v === 20;
export const isDepth = (v: unknown): v is Depth => v === "short" || v === "some" || v === "deep";

const tidy = (s: string) => s.replace(/\s+/g, " ").trim();
const str = (v: unknown, max: number) => (typeof v === "string" ? tidy(v).slice(0, max) : "");

/** What a good answer to each standard point contains, and how deep to go. Bacon's defaults. */
const STANDARD: Record<Purpose, { depth: Depth; good: { da: string; en: string } }[]> = {
  ai_use_cases: [
    { depth: "deep", good: { da: "En konkret opgave, hvor ofte, hvor lang tid og hvilket system", en: "A concrete task, how often, how long and which system" } },
    { depth: "some", good: { da: "Hvad der kopieres eller tastes, og fra hvor til hvor", en: "What is copied or retyped, and from where to where" } },
    { depth: "some", good: { da: "Hvilke AI-værktøjer, til hvad, og hvad de giver", en: "Which AI tools, for what, and what they give" } },
  ],
  challenges: [
    { depth: "deep", good: { da: "Et konkret eksempel fra sidste gang, hvor ofte og hvad det koster i tid", en: "A concrete example from last time, how often and what it costs in time" } },
    { depth: "some", good: { da: "Hvilke teams, hvad der går galt, og hvad det fører til", en: "Which teams, what goes wrong, and what it leads to" } },
    { depth: "some", good: { da: "Hvad der går tabt eller er uklart, og hvem der mangler det (rolle, ikke navn)", en: "What gets lost or is unclear, and who lacks it (a role, not a name)" } },
  ],
};

/** The purpose's standard points, in the organisation's language, with Bacon's depths. */
export function standardPoints(purpose: Purpose, language: string): Point[] {
  return THEMES[purpose].map((q, i) => ({ text: localise(language, q), depth: STANDARD[purpose][i].depth, good: language === "da" ? STANDARD[purpose][i].good.da : STANDARD[purpose][i].good.en, standard: true }));
}

/** Bacon's proposal for what the answers are for. The AI lead rewrites it in their own words. */
export function suggestGoal(purpose: Purpose, language: string): string {
  const da = language === "da";
  if (purpose === "challenges") {
    return da
      ? "Forstå, hvor arbejdet går i stå i og mellem afdelingerne, så vi kan rette de vigtigste processer først."
      : "Understand where work gets stuck within and between departments, so we can fix the most important processes first.";
  }
  return da
    ? "Finde de opgaver i hver afdeling, hvor AI sparer mest tid, så vi kan vælge de første piloter."
    : "Find the tasks in each department where AI saves the most time, so we can choose the first pilots.";
}

/**
 * The plan as the browser sent it, cut to the limits the database also checks. The standard
 * points always come from code; only their depth comes from the browser.
 */
export function cleanPlan(raw: unknown, purpose: Purpose, language: string): RoundPlan {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const sent = (Array.isArray(r.points) ? r.points : []).filter((p): p is Record<string, unknown> => typeof p === "object" && p !== null);
  const sentStandard = sent.filter((p) => p.standard === true);
  const standard = standardPoints(purpose, language).map((p, i) => ({ ...p, depth: isDepth(sentStandard[i]?.depth) ? sentStandard[i].depth : p.depth }));
  const seen = new Set(standard.map((p) => p.text.toLowerCase()));
  const own = sent
    .filter((p) => p.standard !== true)
    .map((p): Point => ({ text: str(p.text, FOCUS_CHARS), depth: isDepth(p.depth) ? p.depth : "some", good: str(p.good, GOOD_CHARS) || null, standard: false }))
    .filter((p) => p.text && !seen.has(p.text.toLowerCase()) && seen.add(p.text.toLowerCase()))
    .slice(0, MAX_FOCUS);
  const context = typeof r.context === "string" ? r.context.trim().slice(0, CONTEXT_CHARS) : "";
  return { minutes: isMinutes(r.minutes) ? r.minutes : DEFAULT_MINUTES, points: [...standard, ...own], goal: str(r.goal, GOAL_CHARS) || null, context: context || null };
}

/** A plan as the database stored it: trusted for shape only after this check. */
export function storedPoints(raw: unknown, purpose: Purpose, language: string): Point[] {
  const points = (Array.isArray(raw) ? raw : [])
    .filter((p): p is Record<string, unknown> => typeof p === "object" && p !== null)
    .map((p): Point => ({ text: str(p.text, 300), depth: isDepth(p.depth) ? p.depth : "some", good: str(p.good, GOOD_CHARS) || null, standard: p.standard === true }))
    .filter((p) => p.text)
    .slice(0, MAX_POINTS);
  // An older round has no points yet: it asks Bacon's standard points.
  return points.length ? points : standardPoints(purpose, language);
}

/** More deep points than the time allows: about one per five minutes. */
export const tooDeep = (points: Point[], minutes: number) => points.filter((p) => p.depth === "deep").length > Math.max(1, Math.floor(minutes / 5));

const join = (names: string[], and: string) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} ${and} ${names[names.length - 1]}`);

/**
 * Bacon's proposed focus points, from what it already knows: the AI tools found in the scan (most
 * used first) and the industry. Short and in the organisation's language; the AI lead edits them.
 */
export function suggestFocus(input: { purpose: Purpose; language: string; industry: string | null; departments: string[]; tools: { name: string; users: number }[] }): Point[] {
  const da = input.language === "da";
  const out: Point[] = [];
  const point = (text: string, good: string | null): Point => ({ text: tidy(text).slice(0, FOCUS_CHARS), depth: "some", good, standard: false });

  const tools = [...input.tools].sort((a, b) => b.users - a.users).map((t) => t.name).filter((n, i, all) => all.indexOf(n) === i).slice(0, 2);
  if (input.purpose === "ai_use_cases" && tools.length) {
    out.push(
      point(
        da ? `Hvordan bruges ${join(tools, "og")} i dag, og hvad giver det?` : `How are ${join(tools, "and")} used today, and what do they give?`,
        da ? "Hvad det bruges til, hvor ofte, og hvad det sparer" : "What it is used for, how often, and what it saves",
      ),
    );
  }

  // A task that is typical for the industry, as a question the interviewer can check.
  const typical = input.industry
    ? suggestFor({ industry: input.industry, departments: input.departments.map((name) => ({ name, people: null })), limit: 6 }).find((s) => s.entry.industries !== "all")
    : undefined;
  if (typical) {
    const problem = inLanguage(typical.entry, input.language).problem.replace(/\.$/, "");
    out.push(point(da ? `${problem}. Kender de det?` : `${problem}. Is that true here?`, null));
  }

  if (input.purpose === "challenges" && input.departments.length > 1) {
    const some = input.departments.slice(0, 3);
    out.push(point(da ? `Samarbejdet mellem ${join(some, "og")}: hvad fungerer, og hvad gør ikke?` : `Working together across ${join(some, "and")}: what works and what doesn't?`, null));
  }

  return out.slice(0, MAX_FOCUS);
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/**
 * The interviewer's set-up for a round, from what the database sent: the points with their depth,
 * the goal, the chosen length and, in a follow-up, the baseline. Checked again here, since it goes
 * into the prompt.
 */
export function interviewFromRound(round: PublicRound, purpose: Purpose = round.purpose): Pick<InterviewConfig, "intro" | "questions" | "minutes" | "round"> {
  // The preview can show another purpose than the round's: then that purpose's standard points.
  const points = purpose === round.purpose ? storedPoints(round.points, purpose, round.language) : standardPoints(purpose, round.language);
  const f = round.followUp;
  const followUp: RoundInterview["followUp"] =
    f && typeof f === "object"
      ? {
          baselineCards: (Array.isArray(f.baselineCards) ? f.baselineCards : []).slice(0, 12).map((c) => ({ title: text(c.title, 80), minutesPerWeek: Number(c.minutesPerWeek) || 0 })).filter((c) => c.title),
          baselineTools: (Array.isArray(f.baselineTools) ? f.baselineTools : []).slice(0, 12).map((t) => ({ name: text(t.name, 60), usedFor: text(t.usedFor, 160) || null })).filter((t) => t.name),
        }
      : null;
  return {
    intro: localise(round.language, INTROS[purpose]),
    questions: points.map((p) => p.text),
    minutes: isMinutes(round.minutes) ? round.minutes : DEFAULT_MINUTES,
    // A programme stage is steered by its profile, not by a round plan.
    round: round.programme
      ? undefined
      : {
          question: text(round.question, 200) || null,
          context: text(round.context, CONTEXT_CHARS) || null,
          goal: text(round.goal, GOAL_CHARS) || null,
          points: points.map((p) => ({ depth: p.depth, good: p.good })),
          standardCount: points.filter((p) => p.standard).length,
          followUp,
        },
  };
}
