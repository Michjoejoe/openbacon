import { list } from "./i18n/format";
import type { UiLocale } from "./i18n/locales";
import { messagesFor } from "./i18n/messages";

// The one thing the AI lead should do now, from where the organisation is. Pure, so it is tested
// without a database: the Overview page passes in what it loaded.

export type OverviewState = {
  today: string; // YYYY-MM-DD
  round: {
    // The round's own page; without it, the Interviews list.
    token?: string;
    open: boolean;
    published: boolean;
    deadline: string;
    responses: number;
    people: number;
    minGroupSize: number;
    teams: { name: string; responses: number; people: number | null }[];
  } | null;
  // Best first: named by people, or Bacon's suggestions while nobody has answered.
  top: { id: string; title: string; hasBrief: boolean; status: string }[];
  pilots: { useCaseId: string; title: string; evaluate: string | null }[];
};

export type NextStep = { title: string; detail: string; action: string; href: string };

const days = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);

/** Departments furthest from showing their use cases. Bigger ones first: more to gain there. */
export function behindTeams(round: NonNullable<OverviewState["round"]>, locale: UiLocale, max = 2) {
  return round.teams
    .filter((t) => t.responses < round.minGroupSize)
    .sort((a, b) => a.responses - b.responses || (b.people ?? 0) - (a.people ?? 0) || a.name.localeCompare(b.name, locale))
    .slice(0, max)
    .map((t) => t.name);
}

export function nextStep(s: OverviewState, locale: UiLocale): NextStep {
  const t = messagesFor(locale).overview.next;
  // A pilot due for evaluation beats everything: that is where the value gets proven.
  const due = s.pilots
    .filter((p) => p.evaluate && days(s.today, p.evaluate) <= 7)
    .sort((a, b) => (a.evaluate ?? "").localeCompare(b.evaluate ?? ""))[0];
  if (due?.evaluate) {
    const left = days(s.today, due.evaluate);
    return {
      title: left < 0 ? t.evaluate(due.title) : left === 0 ? t.evaluateToday(due.title) : t.evaluateIn(due.title, left),
      detail: t.evaluateDetail,
      action: t.openPilot,
      href: `/ideas/${due.useCaseId}`,
    };
  }

  if (!s.round) {
    return { title: t.startTitle, detail: t.startDetail, action: t.startAction, href: "/mapping" };
  }

  const r = s.round;
  if (r.open) {
    const left = days(s.today, r.deadline);
    const behind = behindTeams(r, locale);
    const answered = r.people ? t.answeredOf(r.responses, r.people) : t.answered(r.responses);
    return {
      title: t.daysLeft(answered, left),
      detail: behind.length ? t.behind(list(behind, locale), behind.length, r.minGroupSize) : t.allEnough,
      action: t.shareAgain,
      href: r.token ? `/mapping/rounds/${r.token}` : "/mapping",
    };
  }

  if (!r.published) {
    return { title: t.closedTitle, detail: t.closedDetail, action: t.closedAction, href: r.token ? `/mapping/rounds/${r.token}` : "/mapping" };
  }

  const first = s.top.find((u) => u.status === "new");
  if (first && !first.hasBrief) {
    return { title: t.briefTitle(first.title), detail: t.briefDetail, action: t.briefAction, href: `/ideas/${first.id}` };
  }
  if (first) {
    return { title: t.pilotTitle(first.title), detail: t.pilotDetail, action: t.pilotAction, href: `/ideas/${first.id}` };
  }
  return { title: t.runningTitle, detail: t.runningDetail, action: t.runningAction, href: "/ideas" };
}
