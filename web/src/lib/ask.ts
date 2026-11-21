import type { Dashboard } from "./dashboard";
import { riskLabels, statusLabels } from "./data";
import { formatterFor } from "./i18n/format-bound";
import type { UiLocale } from "./i18n/locales";
import { messagesFor } from "./i18n/messages";
import { modelById } from "./models";
import type { Tool, UseCase } from "./types";
import { economics, roundEstimate, type Brief, type SectionId } from "./use-case-brief";

// Ask Bacon (the MCP tool): questions about the organisation's own AI data, answered with sources.

export type AskSource = { type: "use_case" | "tool" | "page"; id: string; label: string };
export type AskAnswer = { answer: string; sources: AskSource[]; usedExample: boolean };
export type AskTurn = { question: string; answer: string };

/** Questions to start with, in the reader's language. */
export const suggestedQuestions = (locale: UiLocale) => messagesFor(locale).overview.ask.suggested;

export type AskData = {
  dashboard: Dashboard;
  useCases: UseCase[];
  tools: Tool[];
  briefs: Record<string, { brief: Brief; confirmed: SectionId[] }>;
};

/** The facts Claude may answer from. Team level only; no interview answer is tied to a person. */
export function buildContext({ dashboard, useCases, tools, briefs }: AskData) {
  return {
    dashboard: {
      valueLiveDkkPerYear: roundEstimate(dashboard.hero.runRate),
      period: dashboard.period.label,
      valueDeliveredInPeriodDkk: roundEstimate(dashboard.hero.valueDelivered),
      hoursPerYearInProduction: roundEstimate(dashboard.hero.hoursProduction),
      hoursPerYearInPilot: roundEstimate(dashboard.hero.hoursPilot),
      pipeline: dashboard.pipeline,
      interviewsCompleted: dashboard.interviews.completed,
      spend: {
        licencesDkkPerMonth: dashboard.spend.licenceDkk,
        modelsDkkPerMonthLive: roundEstimate(dashboard.spend.modelDkkLive),
        byMonth: dashboard.spend.months.map((m) => ({ month: m.month, dkk: Math.round(m.dkk) })),
      },
      governance: dashboard.governance,
    },
    useCases: useCases.map((u) => {
      const b = briefs[u.id]?.brief;
      const e = b ? economics(b) : null;
      return {
        id: u.id,
        title: u.title,
        department: u.team,
        status: statusLabels[u.status],
        owner: u.ownerName,
        evidence: `${u.mentions} of ${u.interviewsInTeam} in the department mentioned it`,
        estHoursPerYear: u.estHoursPerYear,
        ...(b && e
          ? {
              problem: b.pain.task,
              fix: b.fix.summary,
              builtWith: b.build.builder,
              model: modelById(b.build.model).name,
              runningCostDkkPerMonth: roundEstimate(e.totalDkkPerMonth),
              valueDkkPerYear: roundEstimate(e.valueDkkPerYear),
              pilot: b.pilot,
              riskClass: riskLabels[b.risk.riskClass],
            }
          : {}),
      };
    }),
    tools: tools.map((t) => ({
      id: t.id,
      name: t.name,
      vendor: t.vendor,
      department: t.team,
      owner: t.ownerName,
      riskClass: riskLabels[t.riskClass],
      riskReason: t.riskReason,
      costDkkPerMonth: t.monthlyCost,
      users: t.userCount,
      paidOnCards: t.paymentCount,
      personalData: t.personalData,
    })),
  };
}

/* Example answers, for when no API key is set ------------------------------------ */

const has = (q: string, words: string[]) => words.some((w) => q.includes(w));
const lowerFirst = (s: string) => `${s.charAt(0).toLowerCase()}${s.slice(1)}`;

// Words that pick an example answer, in English and Danish, so a question works in either.
const WORDS = {
  owner: ["owner", "ejer"],
  pilot: ["pilot", "evaluat", "evaluer", "test"],
  risk: ["risk", "risik", "ai act", "compliance", "law", "lov"],
  model: ["token", "model"],
  spend: ["spend", "cost", "licen", "pay", "money", "price", "udgift", "bruger vi", "koster", "pris", "betal", "penge"],
  worth: ["worth", "value", "save", "saved", "roi", "hours", "benefit", "værd", "spar", "timer", "gevinst"],
};

export function exampleAnswer(question: string, { dashboard: d, useCases, tools, briefs }: AskData, locale: UiLocale): AskAnswer {
  const q = question.toLowerCase();
  const t = messagesFor(locale).overview.ask.example;
  const f = formatterFor(locale);
  const answer = (text: string, sources: AskSource[]): AskAnswer => ({ answer: text, sources, usedExample: true });

  if (has(q, WORDS.owner)) {
    const ownerless = tools.filter((x) => !x.ownerName);
    return answer(
      [t.ownerless(ownerless.length, tools.length, f.list(ownerless.map((x) => x.name))), ownerless.some((x) => x.hrFlag) ? t.hiringFirst : ""].join(" ").trim(),
      [{ type: "page", id: "/register?owner=no", label: t.noOwnerSource }, ...ownerless.slice(0, 3).map((x) => ({ type: "tool" as const, id: x.id, label: x.name }))],
    );
  }
  if (has(q, WORDS.pilot)) {
    const pilots = useCases.filter((u) => u.status === "pilot");
    const lines = pilots.map((u) => {
      const p = briefs[u.id]?.brief.pilot;
      if (!p) return u.title;
      const today = new Date().toISOString().slice(0, 10);
      const when = !p.evaluate ? t.noEvaluation : p.evaluate === today ? t.dueToday : p.evaluate < today ? t.wasDue(f.longDate(p.evaluate)) : t.evaluatedOn(f.longDate(p.evaluate));
      return t.pilotLine(u.title, u.team, when, lowerFirst(p.successMetric));
    });
    return answer(
      pilots.length ? `${t.inPilot(pilots.length)} ${lines.join(" ")}` : t.nothingInPilot,
      pilots.map((u) => ({ type: "use_case" as const, id: u.id, label: u.title })),
    );
  }
  if (has(q, WORDS.risk)) {
    const high = tools.filter((x) => x.riskClass === "high_risk" || x.riskClass === "prohibited");
    const art50 = tools.filter((x) => x.riskClass === "art50");
    return answer(
      [
        t.highRisk(high.length, f.list(high.map((x) => x.name))),
        // The reasons are the register's own notes, so they stay in the language they were written in.
        ...high.map((x) => `${x.name}: ${x.riskReason}`),
        t.art50(art50.length, f.list(art50.map((x) => x.name))),
        t.noOwnerRegister(d.governance.withoutOwner),
      ].join(" "),
      [...high.map((x) => ({ type: "tool" as const, id: x.id, label: x.name })), { type: "page", id: "/register?risk=art50", label: t.art50Source }],
    );
  }
  if (has(q, WORDS.model)) {
    const live = d.modelUse.filter((m) => m.live);
    return answer(
      t.tokens(
        f.number(roundEstimate(live.reduce((n, m) => n + m.tokens, 0))),
        f.dkk(roundEstimate(d.spend.modelDkkLive)),
        d.modelUse[0]?.title ?? "",
        f.dkk(roundEstimate(d.modelUse[0]?.dkk ?? 0)),
      ),
      d.modelUse.slice(0, 3).map((m) => ({ type: "use_case" as const, id: m.id, label: m.title })),
    );
  }
  if (has(q, WORDS.spend)) {
    const top = d.spend.topTools.slice(0, 3);
    const spendChange = Math.round(d.spend.months[d.spend.months.length - 1].dkk - d.spend.months[0].dkk);
    return answer(
      [
        t.spend(f.dkk(d.spend.licenceDkk), f.dkk(roundEstimate(d.spend.modelDkkLive))),
        t.spendChange(spendChange >= 0, f.dkk(Math.abs(spendChange))),
        t.biggest(f.list(top.map((x) => t.toolCost(x.name, f.dkk(x.monthlyCost))))),
        t.scattered(d.governance.scatteredPayments),
      ].join(" "),
      [{ type: "page", id: "/register?sort=cost", label: t.byCostSource }, ...top.map((x) => ({ type: "tool" as const, id: x.id, label: x.name }))],
    );
  }
  if (has(q, WORDS.worth)) {
    const live = useCases.filter((u) => u.status === "pilot" || u.status === "rolled_out");
    return answer(
      t.worth(
        f.dkk(roundEstimate(d.hero.runRate)),
        f.dkk(roundEstimate(d.hero.valueDelivered)),
        f.number(roundEstimate(d.hero.hoursProduction)),
        f.number(roundEstimate(d.hero.hoursPilot)),
        d.pipeline[1].count,
        f.number(d.pipeline[1].hours),
      ),
      live.map((u) => ({ type: "use_case" as const, id: u.id, label: u.title })),
    );
  }
  return answer(t.fallback, []);
}
