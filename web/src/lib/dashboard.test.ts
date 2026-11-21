import { describe, expect, it } from "vitest";
import { exampleAnswer, suggestedQuestions } from "./ask";
import { dashboard } from "./dashboard";
import { DEFAULT_FILTERS, describeFilters, filtersToParams, parseFilters, rangeLabel, resolvePeriod } from "./dashboard-filters";
import { briefs, currentMonth, interviewsByMonth, tools, useCases } from "./demo-data";
import { economics } from "./use-case-brief";

const input = { useCases, tools, briefs, interviewsByMonth, currentMonth };
const d = dashboard(input);
const v4 = economics(briefs.u4.brief).valueDkkPerYear;
const v5 = economics(briefs.u5.brief).valueDkkPerYear;

describe("dashboard, last six months (default)", () => {
  it("covers June to November", () => {
    expect(d.period.months).toEqual(["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]);
  });

  it("counts ideas collected per stage", () => {
    const stage = Object.fromEntries(d.pipeline.map((p) => [p.stage, p.count]));
    expect(stage).toEqual({ All: 6, New: 3, Pilot: 1, "Rolled out": 1, Stopped: 1 });
  });

  it("counts value only for the months each use case was live", () => {
    // Meetings went live in August (4 months), customer emails in October (2 months).
    expect(d.hero.valueDelivered).toBeCloseTo((v5 / 12) * 4 + (v4 / 12) * 2, 6);
    expect(d.hero.runRate).toBeCloseTo(v4 + v5, 6);
  });

  it("builds monthly spend from when each tool appeared, plus live model cost", () => {
    const nov = d.spend.months.at(-1)!;
    expect(nov.licences).toBe(tools.reduce((n, t) => n + t.monthlyCost, 0));
    expect(nov.models).toBeCloseTo(economics(briefs.u4.brief).modelDkkPerMonth, 6);
    expect(d.spend.months[0].licences).toBeLessThan(nov.licences);
  });

  it("compares with the six months before", () => {
    expect(dashboard(input, DEFAULT_FILTERS).change).toMatchObject({ collected: { delta: 6, previous: 0 }, interviews: { delta: 41, previous: 0 } });
  });
});

describe("dashboard filters", () => {
  it("limits everything to the chosen departments", () => {
    const sales = dashboard(input, { ...DEFAULT_FILTERS, depts: ["Sales"] });
    expect(sales.pipeline[0].count).toBe(2);
    expect(sales.interviews.completed).toBe(11);
    expect(sales.governance.tools).toBe(2);
    expect(sales.spend.topTools.map((t) => t.name)).toEqual(["Grammarly"]);
  });

  it("never offers company-wide tools as a department", () => {
    expect(d.departments).not.toContain("Several teams");
    expect(d.departments).toContain("Engineering");
  });

  it("shows this month on its own", () => {
    const month = dashboard(input, { ...DEFAULT_FILTERS, range: "month" });
    expect(month.period.months).toEqual(["2026-11"]);
    expect(month.pipeline[0].count).toBe(0);
    expect(month.interviews.completed).toBe(10);
  });

  it("compares like with like when the previous period has data", () => {
    const three = dashboard(input, { ...DEFAULT_FILTERS, range: "3m" });
    // Sep-Nov against Jun-Aug: 41 interviews against none, ideas 4 against 2.
    expect(three.change?.collected).toEqual({ delta: 2, previous: 2 });
    expect(three.change?.spendTotal.previous).toBeGreaterThan(0);
  });

  it("gives a monthly trend for each key figure", () => {
    expect(d.trend.map((m) => m.month)).toEqual(d.period.months);
    expect(d.trend.reduce((n, m) => n + m.collected, 0)).toBe(d.pipeline[0].count);
    expect(d.trend.at(-1)!.spend).toBeCloseTo(d.spend.latestDkk, 6);
    expect(d.trend.at(-1)!.live).toBe(d.live.production + d.live.pilot);
  });

  it("has no previous period for all time", () => {
    expect(dashboard(input, { ...DEFAULT_FILTERS, range: "all" }).change).toBeNull();
  });

  it("accepts a custom period given backwards", () => {
    expect(resolvePeriod({ ...DEFAULT_FILTERS, range: "custom", from: "2026-10", to: "2026-08" }, "2026-11", "2026-06").months).toEqual([
      "2026-08",
      "2026-09",
      "2026-10",
    ]);
  });

  it("round-trips through the URL and ignores nonsense", () => {
    const f = { ...DEFAULT_FILTERS, range: "custom" as const, from: "2026-07", to: "2026-09", depts: ["Sales", "HR"] };
    expect(parseFilters(filtersToParams(f))).toEqual(f);
    expect(parseFilters(new URLSearchParams("range=forever&from=2026-13"))).toEqual(DEFAULT_FILTERS);
    expect(filtersToParams(DEFAULT_FILTERS).toString()).toBe("");
  });
});

describe("Ask Bacon example answers", () => {
  const data = { dashboard: d, useCases, tools, briefs };

  it("answers the suggested questions from the same numbers as the dashboard", () => {
    expect(exampleAnswer("Which tools have no owner?", data, "en").answer).toMatch(/^7 of 12 AI tools have no owner/);
    expect(exampleAnswer("What is in pilot, and when do we evaluate it?", data, "en").sources[0]).toMatchObject({ type: "use_case", id: "u4" });
    expect(exampleAnswer("Where are our AI Act risks?", data, "en").answer).toContain("Teamtailor AI");
  });

  it("says what it can answer instead of making something up", () => {
    expect(exampleAnswer("What is the weather?", data, "en").sources).toEqual([]);
  });

  it("answers the Danish suggested questions in Danish", () => {
    const [worth, spend, owners, pilots, risks] = suggestedQuestions("da");
    expect(exampleAnswer(owners, data, "da").answer).toMatch(/^7 af 12 AI-værktøjer har ingen ejer/);
    expect(exampleAnswer(owners, data, "da").sources[0].label).toBe("Register: ingen ejer");
    expect(exampleAnswer(pilots, data, "da").sources[0]).toMatchObject({ type: "use_case", id: "u4" });
    expect(exampleAnswer(risks, data, "da").answer).toContain("er højrisiko");
    expect(exampleAnswer(spend, data, "da").answer).toMatch(/^Omkring [\d.]+ kr\. om måneden/);
    expect(exampleAnswer(worth, data, "da").answer).toMatch(/^AI i drift er omkring [\d.]+ kr\. værd om året/);
  });
});

describe("describeFilters", () => {
  it("names the period and departments in the reader's language", () => {
    const f = { ...DEFAULT_FILTERS, depts: ["Sales", "HR"] };
    expect(describeFilters(f, ["2026-06", "2026-11"], "en")).toBe("Last 6 months (Jun 2026 – Nov 2026) · Sales, HR");
    expect(describeFilters(DEFAULT_FILTERS, ["2026-06", "2026-11"], "da")).toBe("Seneste 6 måneder (jun 2026 – nov 2026) · Alle afdelinger");
    expect(rangeLabel("ytd", "da")).toBe("År til dato");
  });
});
