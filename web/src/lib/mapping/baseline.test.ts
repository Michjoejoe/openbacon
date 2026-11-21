import { describe, expect, it } from "vitest";
import { buildBaseline, type ChallengeFinding } from "./baseline";
import { ACROSS_COMPANY } from "./catalogue";
import type { MappingProgress } from "./types";

const progress = (teams: [string, number][]): MappingProgress => ({
  responses: teams.reduce((n, [, r]) => n + r, 0),
  people: 0,
  minGroupSize: 5,
  teams: teams.map(([name, responses]) => ({ name, people: null, responses })),
});

let n = 0;
const finding = (over: Partial<ChallengeFinding>): ChallengeFinding => ({
  id: `f${n++}`,
  title: "Orders wait for approval",
  team: "Sales",
  minutesPerWeek: 60,
  kind: "process",
  otherTeams: [],
  fix: "process",
  idea: null,
  ...over,
});

describe("buildBaseline", () => {
  it("shows nothing before there are enough answers", () => {
    const b = buildBaseline([finding({})], progress([["Sales", 3]]));
    expect(b.open).toBe(false);
    expect(b.totals.mentions).toBe(0);
    expect(b.byKind.process.themes).toEqual([]);
  });

  it("pools small departments, so no one can be singled out", () => {
    const b = buildBaseline([finding({ team: "Sales" }), finding({ team: "HR" })], progress([["Sales", 6], ["HR", 2]]));
    expect(b.teams.map((t) => t.name)).toEqual(["Sales", ACROSS_COMPANY]);
    expect(b.teams.find((t) => t.name === ACROSS_COMPANY)?.responses).toBe(2);
    expect(b.byKind.process.themes[0].teams).toEqual([ACROSS_COMPANY, "Sales"].sort());
  });

  it("merges the same challenge across people, by kind", () => {
    const b = buildBaseline(
      [finding({}), finding({ title: "orders wait for approval!" }), finding({ kind: "coordination", title: "Orders wait for approval" })],
      progress([["Sales", 6]]),
    );
    expect(b.byKind.process.themes[0]).toMatchObject({ mentions: 2, hoursPerWeek: 2 });
    expect(b.byKind.coordination.themes[0].mentions).toBe(1);
    expect(b.totals.themes).toBe(2);
  });

  it("uses Claude's grouping when there is one, and the title rule for the rest", () => {
    const a = finding({ title: "Waiting for sign-off" });
    const c = finding({ title: "Approvals take days" });
    const d = finding({ title: "Something else" });
    const b = buildBaseline([a, c, d], progress([["Sales", 6]]), [{ title: "Approvals are slow", findingIds: [a.id, c.id] }]);
    expect(b.byKind.process.themes.map((t) => [t.title, t.mentions])).toEqual([
      ["Approvals are slow", 2],
      ["Something else", 1],
    ]);
  });

  it("counts handoffs between departments both ways as one pair", () => {
    const b = buildBaseline(
      [finding({ team: "Sales", otherTeams: ["Finance"] }), finding({ team: "Finance", otherTeams: ["Sales"] }), finding({ team: "Sales", otherTeams: ["IT"] })],
      progress([["Sales", 5], ["Finance", 5]]),
    );
    expect(b.handoffs[0]).toEqual({ teams: ["Finance", "Sales"], mentions: 2, hoursPerWeek: 2 });
    expect(b.handoffs).toHaveLength(2);
  });

  it("splits what AI or automation can fix from what needs a process change", () => {
    const b = buildBaseline(
      [finding({ fix: "ai", minutesPerWeek: 120 }), finding({ fix: "automation", title: "Copying orders" }), finding({ fix: "process", title: "Unclear owner" }), finding({ fix: null, title: "Unknown" })],
      progress([["Sales", 6]]),
    );
    expect(b.totals.fixable).toEqual({ mentions: 2, hoursPerWeek: 3 });
    expect(b.totals.process).toEqual({ mentions: 1, hoursPerWeek: 1 });
    expect(b.totals.mentions).toBe(4);
  });
});
