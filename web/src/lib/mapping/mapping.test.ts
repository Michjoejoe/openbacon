import { describe, expect, it } from "vitest";
import { inLanguage } from "../library-da";
import type { UseCase } from "../types";
import { ACROSS_COMPANY, groupByTitle, hoursPerYear, normTitle, visibleCatalogue } from "./catalogue";
import { deadlineFrom, mappingEmail } from "./email";
import { cardFromPain, MAX_PAINS, painsFor } from "./pains";
import type { MappingProgress } from "./types";

const idea = (over: Partial<UseCase>): UseCase => ({
  id: "x",
  title: "Idea",
  description: "",
  team: "Sales",
  estHoursPerYear: 10,
  mentions: 2,
  interviewsInTeam: 2,
  status: "new",
  ownerName: null,
  createdAt: "2026-11-04",
  origin: "typed",
  ...over,
});

const progress = (sales: number, hr: number): MappingProgress => ({
  responses: sales + hr,
  people: 40,
  minGroupSize: 5,
  teams: [
    { name: "Sales", people: 20, responses: sales },
    { name: "HR", people: 3, responses: hr },
  ],
});

describe("visibleCatalogue", () => {
  it("shows nothing people wrote before 5 answers in total", () => {
    expect(visibleCatalogue([idea({})], progress(3, 1))).toEqual([]);
  });

  it("keeps Bacon's suggestions from day one, without counts", () => {
    const [shown] = visibleCatalogue([idea({ origin: "library", mentions: 3 })], progress(3, 1));
    expect(shown).toMatchObject({ origin: "library", mentions: 0, interviewsInTeam: 0 });
  });

  it("hides the department until it has 5 answers itself", () => {
    const shown = visibleCatalogue([idea({ team: "HR" }), idea({ id: "y", team: "Sales" })], progress(6, 2));
    expect(shown.map((u) => u.team)).toEqual([ACROSS_COMPANY, "Sales"]);
  });

  it("leaves ideas from interviews alone", () => {
    expect(visibleCatalogue([idea({ origin: "interview" })], progress(0, 0))).toHaveLength(1);
  });
});

describe("groupByTitle", () => {
  it("merges the same title and adds up the time", () => {
    const groups = groupByTitle([
      { id: "1", task: "Copying orders", team: "Sales", minutesPerWeek: 120, suggestion: null },
      { id: "2", task: "copying orders!", team: "Sales", minutesPerWeek: 60, suggestion: "Orders sync by themselves." },
      { id: "3", task: "Monthly report", team: "HR", minutesPerWeek: 60, suggestion: null },
    ]);
    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({ team: "Sales", findingIds: ["1", "2"], description: "Orders sync by themselves.", hoursPerYear: hoursPerYear([120, 60]) });
  });

  it("keeps no person data, only what the groups need", () => {
    const [group] = groupByTitle([{ id: "1", task: "Reports", team: "HR", minutesPerWeek: 60, suggestion: null }]);
    expect(Object.keys(group).sort()).toEqual(["description", "findingIds", "hoursPerYear", "team", "title"]);
  });
});

describe("painsFor", () => {
  it("puts the department's own pains first and stops at five", () => {
    const pains = painsFor("Sales", null);
    expect(pains.length).toBeLessThanOrEqual(MAX_PAINS);
    expect(pains[0].departments).toContain("Sales");
  });

  it("gives any department five to tap", () => {
    expect(painsFor("Skunkworks", null)).toHaveLength(MAX_PAINS);
  });

  it("never shows one department another department's work", () => {
    for (const team of ["Sales", "Customer service", "Finance", "Marketing", "HR", "IT", "Engineering", "Management", "Operations", "Production", "Logistics"]) {
      expect(painsFor(team, null)).toHaveLength(MAX_PAINS);
      for (const p of painsFor(team, null)) expect(p.departments.length === 0 || p.departments.includes(team)).toBe(true);
    }
  });

  it("matches Danish department names", () => {
    expect(painsFor("Økonomi", null).map((p) => p.id)).toEqual(painsFor("Finance", null).map((p) => p.id));
  });

  it("speaks as the employee, without repeating the same phrase", () => {
    for (const lang of ["da", "en"]) {
      const all = ["Sales", "Finance", "HR", "IT", "Engineering"].flatMap((t) => painsFor(t, null).map((p) => inLanguage(p, lang).pain ?? ""));
      expect(all.filter((p) => /i hånden|by hand/i.test(p))).toEqual([]);
    }
  });

  it("never offers another industry's pains", () => {
    expect(painsFor("Operations", "software").every((p) => p.industries === "all" || p.industries.includes("software"))).toBe(true);
  });

  it("makes a card that keeps the link to the library", () => {
    const entry = painsFor("Sales", null)[0];
    const card = cardFromPain(entry);
    expect(card.libraryId).toBe(entry.id);
    expect(card.aiIdea!.hoursSavedPerWeek).toBeLessThanOrEqual(card.minutesPerWeek / 60);
  });
});

describe("mappingEmail", () => {
  const opts = { orgName: "Nordlys A/S", url: "https://x.test/i/abc", deadline: "2026-11-18" };

  it("carries the link and answers the fear head on", () => {
    const { subject, body } = mappingEmail(opts);
    expect(subject).toContain("10 minutes");
    expect(mappingEmail({ ...opts, minutes: 20 }).body).toContain("about 20 minutes");
    expect(body).toContain(opts.url);
    expect(body).toContain("not who can be spared");
    expect(body).toContain("never by name");
    expect(body).toContain("18 November");
  });

  it("writes Danish for Danish companies", () => {
    const { subject, body } = mappingEmail({ ...opts, language: "da" });
    expect(subject).toContain("10 minutter");
    expect(mappingEmail({ ...opts, language: "da", purpose: "challenges", minutes: 5 }).subject).toContain("5 minutter");
    expect(body).toContain(opts.url);
  });

  it("asks about challenges in a challenges round, with the round's own question and no names", () => {
    const { subject, body } = mappingEmail({ ...opts, language: "da", purpose: "challenges", question: "Hvor går arbejdet i stå?" });
    expect(subject).toContain("sværere");
    expect(body).toContain("Hvor går arbejdet i stå?");
    expect(body).toContain("ikke navne");
    expect(body).toContain("aldrig med navn");
    expect(body).not.toContain("hvor AI kan give");
  });
});

it("sets the deadline two weeks out", () => {
  expect(deadlineFrom(new Date("2026-11-04T10:00:00Z"), 14)).toBe("2026-11-18");
});

describe("normTitle", () => {
  it("treats the same words as the same idea, so answers add up", () => {
    expect(normTitle("Orders typed twice!")).toBe(normTitle("orders  typed twice"));
    expect(normTitle("Tilbud på én gang")).not.toBe(normTitle("Tilbud"));
  });
});
