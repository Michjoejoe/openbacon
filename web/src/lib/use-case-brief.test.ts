import { describe, expect, it } from "vitest";
import { briefs, useCases } from "./demo-data";
import { USD_TO_DKK } from "./models";
import { briefEmail, builderLabel, economics, modelCostPerRunUsd, normalizeBrief, sectionFields, sectionTitle, SECTION_IDS, WORKING_WEEKS } from "./use-case-brief";

describe("economics", () => {
  const pilot = briefs.u4.brief;

  it("prices model use from tokens and the model's list price", () => {
    // 3,000 tokens in at $2/M + 400 out at $10/M = $0.01 a run
    expect(modelCostPerRunUsd(pilot.cost, "claude-sonnet-5-5")).toBeCloseTo(0.01, 6);
    expect(economics(pilot).modelDkkPerMonth).toBeCloseTo(900 * 0.01 * USD_TO_DKK, 6);
  });

  it("uses the prices typed in for another model", () => {
    const cost = { ...pilot.cost, customInputUsd: 1, customOutputUsd: 4 };
    expect(modelCostPerRunUsd(cost, "other")).toBeCloseTo((3000 * 1 + 400 * 4) / 1e6, 9);
  });

  it("costs nothing in model use when included in a licence", () => {
    expect(economics(briefs.u5.brief).modelDkkPerMonth).toBe(0);
    expect(economics(briefs.u5.brief).totalDkkPerMonth).toBe(1370);
  });

  it("values the time saved", () => {
    const e = economics(pilot);
    expect(e.hoursSavedPerYear).toBeCloseTo(12 * WORKING_WEEKS * 0.75, 6);
    expect(e.valueDkkPerYear).toBeCloseTo(e.hoursSavedPerYear * 400, 6);
  });

  it("has no payback when running costs exceed the value", () => {
    const b = { ...pilot, cost: { ...pilot.cost, otherMonthlyDkk: 1_000_000 } };
    expect(economics(b).paybackMonths).toBeNull();
  });

  it("matches each use case's hours in the test data, within 5%", () => {
    for (const u of useCases) {
      const hours = economics(briefs[u.id].brief).hoursSavedPerYear;
      expect(Math.abs(hours - u.estHoursPerYear) / u.estHoursPerYear).toBeLessThan(0.05);
    }
  });
});

describe("normalizeBrief", () => {
  it("keeps a model's draft inside known options and sane numbers", () => {
    const b = normalizeBrief({
      pain: { who: "Sellers in Sales", task: "Write call notes", hoursPerWeek: 7.3, people: 0, whyManual: "Teams and HubSpot aren't connected", quote: "" },
      fix: { summary: "Notes write themselves", steps: "1\n2", humanCheck: "The seller", mustNotTouch: "Prices" },
      build: { builder: "Some new tool", systems: "Teams, HubSpot", model: "gpt-9", dataLocation: "Mars", buildDays: 200 },
      cost: { runsPerMonth: 360, inputTokens: 8000, outputTokens: 700, otherMonthlyDkk: -5, hourlyCostDkk: 50, hoursSavedShare: 150 },
      risk: { riskClass: "dangerous", personalData: "maybe", disclosure: "Customers" },
      pilot: { successMetric: "Notes under 5 minutes" },
    });
    expect(b.build.builder).toBe("Claude or ChatGPT project");
    expect(b.build.model).toBe("claude-sonnet-5-5");
    expect(b.build.dataLocation).toBe("EU");
    expect(b.build.buildDays).toBe(60);
    expect(b.pain.hoursPerWeek).toBe(7.5);
    expect(b.pain.people).toBe(1);
    expect(b.cost.otherMonthlyDkk).toBe(0);
    expect(b.cost.hourlyCostDkk).toBe(200);
    expect(b.cost.hoursSavedShare).toBe(90);
    expect(b.risk.riskClass).toBe("minimal");
    expect(b.risk.personalData).toBe("no");
    expect(b.pilot).toEqual({ start: "", evaluate: "", successMetric: "Notes under 5 minutes", result: "" });
  });

  it("keeps the AI lead's own dates and drops anything that isn't a date", () => {
    expect(normalizeBrief({ pilot: { start: "2026-11-10", evaluate: "next week", successMetric: "x", result: "Saved 3 h" } }).pilot).toEqual({
      start: "2026-11-10",
      evaluate: "",
      successMetric: "x",
      result: "Saved 3 h",
    });
  });
});

describe("labels in the reader's language", () => {
  it("titles each section", () => {
    expect(SECTION_IDS.map((id) => sectionTitle(id, "en"))).toEqual(["The problem", "The fix", "Built with", "Cost and value", "Risk", "Pilot"]);
    expect(sectionTitle("pain", "da")).toBe("Problemet");
  });

  it("labels fields and options but keeps the stored values", () => {
    const en = sectionFields("build", "en");
    const da = sectionFields("build", "da");
    expect(en.map((f) => f.key)).toEqual(da.map((f) => f.key));
    expect(en.find((f) => f.key === "builder")?.label).toBe("Built in");
    const builder = da.find((f) => f.key === "builder");
    expect(builder?.label).toBe("Bygget i");
    expect(builder?.options?.find((o) => o.value === "Bought tool")?.label).toBe("Købt værktøj");
    expect(da.find((f) => f.key === "dataLocation")?.options?.map((o) => o.value)).toEqual(["EU", "EU (Microsoft 365)", "Outside the EU"]);
    const risk = sectionFields("risk", "da").find((f) => f.key === "riskClass");
    expect(risk?.options?.find((o) => o.value === "high_risk")?.label).toBe("Højrisiko");
  });

  it("shows only the custom price fields that belong to another model", () => {
    expect(sectionFields("cost", "en").filter((f) => f.showIf).map((f) => f.key)).toEqual(["customInputUsd", "customOutputUsd"]);
  });

  it("names unknown builders as stored", () => {
    expect(builderLabel("Claude or ChatGPT project", "da")).toBe("Claude- eller ChatGPT-projekt");
    expect(builderLabel("Something new", "da")).toBe("Something new");
  });

  it("writes the email summary in the reader's language", () => {
    const brief = briefs.u4.brief;
    const dkk = (n: number) => `${n} kr.`;
    expect(briefEmail("Notes", "Pilot", brief, "https://x", dkk).text).toContain("The problem:");
    const da = briefEmail("Noter", "Pilot", brief, "https://x", dkk, "da");
    expect(da.text).toContain("Problemet:");
    expect(da.text).toContain("Hele use casen: https://x");
    expect(da.html).toContain("Åbn hele use casen i Bacon");
  });
});
