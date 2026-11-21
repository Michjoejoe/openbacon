import { describe, expect, it } from "vitest";
import { rankUseCases, whyFirst } from "./priority";
import type { UseCase } from "./types";

const idea = (id: string, over: Partial<UseCase> = {}): UseCase => ({
  id,
  title: id,
  description: "",
  team: "Sales",
  estHoursPerYear: 100,
  mentions: 3,
  interviewsInTeam: 10,
  status: "new",
  ownerName: null,
  createdAt: "2026-11-05",
  origin: "typed",
  ...over,
});

const order = (...args: Parameters<typeof rankUseCases>) => rankUseCases(...args).map((r) => r.useCase.id);

describe("rankUseCases", () => {
  it("puts time saved and many mentions first", () => {
    expect(order([idea("small", { estHoursPerYear: 10, mentions: 1 }), idea("big", { estHoursPerYear: 500, mentions: 9 })])).toEqual(["big", "small"]);
  });

  it("leaves out what nobody named, and what is already decided", () => {
    const list = [idea("none", { mentions: 0 }), idea("pilot", { status: "pilot" }), idea("no", { status: "rejected" }), idea("ok")];
    expect(order(list)).toEqual(["ok"]);
  });

  it("never suggests something prohibited", () => {
    expect(order([idea("banned", { riskClass: "prohibited", mentions: 50 })])).toEqual([]);
  });

  it("marks down high risk and says why", () => {
    const [first, second] = rankUseCases([idea("risky", { riskClass: "high_risk" }), idea("safe", { riskClass: "minimal" })]);
    expect(first.useCase.id).toBe("safe");
    expect(second.caution).toMatch(/DPO/);
    expect(rankUseCases([idea("risky", { riskClass: "high_risk" })], [], "da")[0].caution).toBe("Højrisiko efter AI Act. Tal med jeres DPO først.");
  });

  it("trusts written answers over tapped suggestions", () => {
    expect(order([idea("tapped", { origin: "library", mentions: 3 }), idea("written", { origin: "typed", mentions: 3 })])).toEqual(["written", "tapped"]);
  });

  it("lets goals shift the order", () => {
    const list = [idea("hours", { estHoursPerYear: 500, mentions: 2 }), idea("reach", { estHoursPerYear: 300, mentions: 3 })];
    expect(order(list, ["time"])[0]).toBe("hours");
    expect(order(list, ["adoption"])[0]).toBe("reach");
  });
});

it("gives the reason with its source", () => {
  expect(whyFirst(idea("x", { mentions: 9, interviewsInTeam: 11, estHoursPerYear: 1200 }), "en")).toBe("9 of 11 in Sales named it · ≈ 1,200 hours a year, estimated");
  expect(whyFirst(idea("x", { mentions: 9, interviewsInTeam: 11, estHoursPerYear: 1200, team: "Salg" }), "da")).toBe("9 af 11 i Salg nævnte det · ≈ 1.200 timer om året, anslået");
  expect(whyFirst(idea("x", { mentions: 2, interviewsInTeam: 0, estHoursPerYear: 0 }), "da")).toBe("2 nævnte det");
});
