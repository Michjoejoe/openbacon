import { describe, expect, it } from "vitest";
import { behindTeams, nextStep, type OverviewState } from "./overview";

const round = (over: Partial<NonNullable<OverviewState["round"]>> = {}): NonNullable<OverviewState["round"]> => ({
  open: true,
  published: false,
  deadline: "2026-11-19",
  responses: 2,
  people: 66,
  minGroupSize: 5,
  teams: [
    { name: "Sales", responses: 2, people: 20 },
    { name: "Production", responses: 0, people: 30 },
    { name: "Operations", responses: 0, people: 10 },
    { name: "Marketing", responses: 6, people: 6 },
  ],
  ...over,
});
const base: OverviewState = { today: "2026-11-07", round: round(), top: [], pilots: [] };

describe("nextStep", () => {
  it("starts with the mapping when there is none", () => {
    expect(nextStep({ ...base, round: null }, "en").href).toBe("/mapping");
  });

  it("names the departments that are behind while the mapping runs", () => {
    const step = nextStep(base, "en");
    expect(step.title).toBe("2 of 66 have answered, 12 days left");
    expect(step.detail).toContain("Production and Operations need 5 answers");
  });

  it("asks to publish once the mapping has closed", () => {
    expect(nextStep({ ...base, round: round({ open: false }) }, "en").action).toBe("Check and publish");
  });

  it("moves to the brief, then the pilot, for the top use case", () => {
    const done = { ...base, round: round({ open: false, published: true }) };
    expect(nextStep({ ...done, top: [{ id: "u1", title: "Calls turn into notes", hasBrief: false, status: "new" }] }, "en").action).toBe("Write the brief");
    expect(nextStep({ ...done, top: [{ id: "u1", title: "Calls turn into notes", hasBrief: true, status: "new" }] }, "en").action).toBe("Start pilot");
  });

  it("puts a pilot that is due for evaluation first, even during a mapping", () => {
    const step = nextStep({ ...base, pilots: [{ useCaseId: "u1", title: "Calls turn into notes", evaluate: "2026-11-10" }] }, "en");
    expect(step.title).toBe('Evaluate "Calls turn into notes" in 3 days');
    expect(step.href).toBe("/ideas/u1");
  });

  it("ignores pilots that are weeks away", () => {
    expect(nextStep({ ...base, pilots: [{ useCaseId: "u1", title: "x", evaluate: "2026-12-05" }] }, "en").href).toBe("/mapping");
  });

  it("speaks Danish, with Danish plurals and lists", () => {
    const step = nextStep(base, "da");
    expect(step.title).toBe("2 af 66 har svaret, 12 dage tilbage");
    expect(step.detail).toContain("Production og Operations skal have 5 svar");
    expect(step.action).toBe("Del linket igen");
    expect(nextStep({ ...base, round: round({ deadline: "2026-11-08", people: 0 }) }, "da").title).toBe("2 har svaret, 1 dag tilbage");
    expect(nextStep({ ...base, pilots: [{ useCaseId: "u1", title: "Opkald bliver til noter", evaluate: "2026-11-08" }] }, "da").title).toBe(
      'Evaluér "Opkald bliver til noter" om 1 dag',
    );
  });

  it("says one person in English when one has answered", () => {
    expect(nextStep({ ...base, round: round({ responses: 1, people: 0 }) }, "en").title).toBe("1 person has answered, 12 days left");
  });
});

describe("behindTeams", () => {
  it("lists the departments furthest from showing their use cases", () => {
    expect(behindTeams(round(), "en")).toEqual(["Production", "Operations"]);
  });
});
