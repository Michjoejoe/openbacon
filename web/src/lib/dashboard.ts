import { describeFilters, monthsBetween, resolvePeriod, DEFAULT_FILTERS, type DashboardFilters } from "./dashboard-filters";
import type { Tool, UseCase } from "./types";
import { economics, type Brief, type SectionId } from "./use-case-brief";

// Everything the management dashboard shows, for a period and a set of departments,
// computed from the same data as the rest of the app. Pure, so the app, the share link
// and Ask Bacon agree on every number.

export type DashboardInput = {
  useCases: UseCase[];
  tools: Tool[];
  briefs: Record<string, { brief: Brief; confirmed: SectionId[] }>;
  interviewsByMonth: { month: string; team: string; count: number }[];
  currentMonth: string;
};

const LIVE = new Set(["pilot", "rolled_out"]);
// Tools used across the company belong to no single department.
const SHARED_TEAM = "Several teams";

const sum = (xs: number[]) => xs.reduce((n, x) => n + x, 0);

export function dashboard(input: DashboardInput, filters: DashboardFilters = DEFAULT_FILTERS) {
  const { useCases, tools, briefs, interviewsByMonth, currentMonth } = input;
  const inDept = (team: string) => (filters.depts.length === 0 ? true : filters.depts.includes(team));

  const departments = [...new Set([...useCases.map((u) => u.team), ...tools.map((t) => t.team), ...interviewsByMonth.map((i) => i.team)])]
    .filter((t) => t !== SHARED_TEAM)
    .sort();

  const earliest = [...useCases.map((u) => u.createdAt.slice(0, 7)), ...tools.map((t) => t.firstSeen), ...interviewsByMonth.map((i) => i.month)].sort()[0] ?? currentMonth;
  const { months, previous } = resolvePeriod(filters, currentMonth, earliest);

  const cases = useCases.filter((u) => u.status !== "rejected" && inDept(u.team));
  const toolsHere = tools.filter((t) => inDept(t.team));
  const econ = (u: UseCase) => (briefs[u.id] ? economics(briefs[u.id].brief) : null);
  // A live use case delivers value from the month its pilot started.
  const liveFrom = (u: UseCase) => (LIVE.has(u.status) ? (briefs[u.id]?.brief.pilot.start.slice(0, 7) ?? null) : null);

  function periodMetrics(period: string[]) {
    const set = new Set(period);
    const collected = cases.filter((u) => set.has(u.createdAt.slice(0, 7)));
    const interviews = sum(interviewsByMonth.filter((i) => set.has(i.month) && inDept(i.team)).map((i) => i.count));

    let valueDelivered = 0;
    let hoursProduction = 0;
    let hoursPilot = 0;
    for (const u of cases) {
      const from = liveFrom(u);
      const e = econ(u);
      if (!from || !e) continue;
      const liveMonths = period.filter((m) => m >= from && m <= currentMonth).length;
      valueDelivered += (e.valueDkkPerYear / 12) * liveMonths;
      if (u.status === "rolled_out") hoursProduction += (e.hoursSavedPerYear / 12) * liveMonths;
      else hoursPilot += (e.hoursSavedPerYear / 12) * liveMonths;
    }

    const spendByMonth = period.map((month) => {
      const licences = sum(toolsHere.filter((t) => t.firstSeen <= month).map((t) => t.monthlyCost));
      const models = sum(
        cases
          .filter((u) => {
            const from = liveFrom(u);
            return from !== null && from <= month && briefs[u.id]?.brief.build.model !== "licence";
          })
          .map((u) => econ(u)?.modelDkkPerMonth ?? 0),
      );
      return { month, licences, models, dkk: licences + models };
    });

    return { collected, interviews, valueDelivered, hoursProduction, hoursPilot, spendByMonth, spendTotal: sum(spendByMonth.map((m) => m.dkk)) };
  }

  const now = periodMetrics(months);
  const before = previous ? periodMetrics(previous) : null;
  const byStatus = (s: UseCase["status"]) => now.collected.filter((u) => u.status === s);
  const hours = (list: UseCase[]) => sum(list.map((u) => u.estHoursPerYear));

  // Tokens and model cost a month per use case. Live ones are spend; new ones are what they'd cost.
  const modelUse = cases
    .filter((u) => u.status !== "stopped" && briefs[u.id] && briefs[u.id].brief.build.model !== "licence")
    .map((u) => {
      const b = briefs[u.id].brief;
      return {
        id: u.id,
        title: u.title,
        live: LIVE.has(u.status),
        tokens: b.cost.runsPerMonth * (b.cost.inputTokens + b.cost.outputTokens),
        dkk: economics(b).modelDkkPerMonth,
      };
    })
    .sort((a, b) => b.tokens - a.tokens);

  const periodSet = new Set(months);
  const topTools = toolsHere
    .map((t) => ({ ...t, periodCost: t.monthlyCost * [...periodSet].filter((m) => t.firstSeen <= m).length }))
    .filter((t) => t.periodCost > 0)
    .sort((a, b) => b.periodCost - a.periodCost)
    .slice(0, 5);

  const runRate = sum(cases.filter((u) => liveFrom(u)).map((u) => econ(u)?.valueDkkPerYear ?? 0));
  const latest = now.spendByMonth[now.spendByMonth.length - 1];

  return {
    filters,
    departments,
    // In English: the label is for Ask Bacon's context. Screens describe the period in the reader's language.
    period: { months, previous, label: describeFilters(filters, months, "en"), available: monthsBetween(earliest, currentMonth) },
    // Live right now in the chosen departments, whatever the period.
    live: { production: cases.filter((u) => u.status === "rolled_out").length, pilot: cases.filter((u) => u.status === "pilot").length },
    hero: { valueDelivered: now.valueDelivered, runRate, hoursProduction: now.hoursProduction, hoursPilot: now.hoursPilot },
    // Month by month inside the period, for the small trend lines on the key figures.
    trend: months.map((month) => {
      const m = periodMetrics([month]);
      return {
        month,
        valueDelivered: m.valueDelivered,
        collected: m.collected.length,
        spend: m.spendTotal,
        live: cases.filter((u) => {
          const from = liveFrom(u);
          return from !== null && from <= month;
        }).length,
      };
    }),
    // Change against the previous period. "previous" is kept so a jump from nothing isn't shown as growth.
    change: before
      ? {
          collected: { delta: now.collected.length - before.collected.length, previous: before.collected.length },
          interviews: { delta: now.interviews - before.interviews, previous: before.interviews },
          spendTotal: { delta: now.spendTotal - before.spendTotal, previous: before.spendTotal },
          valueDelivered: { delta: now.valueDelivered - before.valueDelivered, previous: before.valueDelivered },
        }
      : null,
    pipeline: [
      { stage: "All", status: "all", count: now.collected.length, hours: hours(now.collected) },
      { stage: "New", status: "new", count: byStatus("new").length, hours: hours(byStatus("new")) },
      { stage: "Pilot", status: "pilot", count: byStatus("pilot").length, hours: hours(byStatus("pilot")) },
      { stage: "Rolled out", status: "rolled_out", count: byStatus("rolled_out").length, hours: hours(byStatus("rolled_out")) },
      { stage: "Stopped", status: "stopped", count: byStatus("stopped").length, hours: hours(byStatus("stopped")) },
    ],
    interviews: { completed: now.interviews },
    spend: {
      months: now.spendByMonth,
      total: now.spendTotal,
      latestDkk: latest?.dkk ?? 0,
      licenceDkk: latest?.licences ?? 0,
      modelDkkLive: latest?.models ?? 0,
      topTools,
    },
    modelUse,
    governance: {
      tools: toolsHere.length,
      withoutOwner: toolsHere.filter((t) => !t.ownerName).length,
      highRisk: toolsHere.filter((t) => t.riskClass === "high_risk" || t.riskClass === "prohibited").length,
      art50: toolsHere.filter((t) => t.riskClass === "art50").length,
      personalData: toolsHere.filter((t) => t.personalData).length,
      scatteredPayments: toolsHere.filter((t) => t.paymentCount > 1).length,
    },
  };
}

export type Dashboard = ReturnType<typeof dashboard>;
