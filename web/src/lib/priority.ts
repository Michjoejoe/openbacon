import { formatNumber } from "./i18n/format";
import type { UiLocale } from "./i18n/locales";
import { messagesFor } from "./i18n/messages";
import type { RiskClass, UseCase } from "./types";

// Which use cases to do first. Three things count: the time it saves, how many people named it,
// and the risk. The AI lead's goals shift the weights, so there are no sliders to set.

export type Goal = "time" | "spend" | "compliance" | "adoption";

export type Ranked = { useCase: UseCase; score: number; caution: string | null };

const RISK_FACTOR: Record<RiskClass, number> = { prohibited: 0, high_risk: 0.5, art50: 0.9, minimal: 1 };
const LIBRARY_RISK_FACTOR = 0.7;
// Tapping a suggestion says less than writing it yourself, because the suggestion led the answer.
const TAPPED_MENTION = 0.7;

const weights = (goals: Goal[]) => ({
  time: goals.includes("time") || goals.includes("spend") ? 0.65 : 0.5,
  reach: goals.includes("adoption") ? 0.65 : 0.5,
  // Goals about compliance make risk count double.
  riskPower: goals.includes("compliance") ? 2 : 1,
});

function riskFactor(u: UseCase) {
  const byClass = u.riskClass ? RISK_FACTOR[u.riskClass] : 1;
  return u.riskNote ? Math.min(byClass, LIBRARY_RISK_FACTOR) : byClass;
}

function caution(u: UseCase, locale: UiLocale) {
  const t = messagesFor(locale).ideas.priority;
  if (u.riskClass === "high_risk") return t.highRisk;
  if (u.riskClass === "art50") return t.art50;
  return u.riskNote ?? null;
}

const evidence = (u: UseCase) => u.mentions * (u.origin === "library" ? TAPPED_MENTION : 1);

/** Use cases people actually named, best first. Finished, stopped and prohibited ones are out. */
export function rankUseCases(useCases: UseCase[], goals: Goal[] = [], locale: UiLocale = "en"): Ranked[] {
  const open = useCases.filter((u) => u.status === "new" && u.mentions > 0 && u.riskClass !== "prohibited");
  const w = weights(goals);
  const maxHours = Math.max(...open.map((u) => u.estHoursPerYear), 1);
  const maxReach = Math.max(...open.map(evidence), 1);
  return open
    .map((useCase) => {
      const value = w.time * (useCase.estHoursPerYear / maxHours) + w.reach * (evidence(useCase) / maxReach);
      return { useCase, score: value * riskFactor(useCase) ** w.riskPower, caution: caution(useCase, locale) };
    })
    .sort((a, b) => b.score - a.score || a.useCase.title.localeCompare(b.useCase.title));
}

/** The reason in numbers, with their source. */
export function whyFirst(u: UseCase, locale: UiLocale = "en") {
  const t = messagesFor(locale).ideas.priority;
  const said = u.interviewsInTeam > 0 ? t.namedInTeam(u.mentions, u.interviewsInTeam, u.team) : t.named(u.mentions);
  return u.estHoursPerYear > 0 ? `${said} · ${t.hoursEstimated(formatNumber(u.estHoursPerYear, locale))}` : said;
}
