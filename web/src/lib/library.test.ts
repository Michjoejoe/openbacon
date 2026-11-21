import { describe, expect, it } from "vitest";
import { useCases } from "./demo-data";
import { alreadyHave, guessIndustry, ideaFromLibrary, LIBRARY, suggestFor } from "./library";
import { inLanguage } from "./library-da";

describe("suggestFor", () => {
  it("puts the website picks first, then ideas for the industry, then general ones", () => {
    const s = suggestFor({ industry: "logistics", departments: [], picks: [{ id: "invoice-coding", why: "Lots of freight invoices" }] });
    expect(s[0]).toMatchObject({ entry: { id: "invoice-coding" }, why: "Lots of freight invoices" });
    expect(s.slice(1, 3).map((x) => x.entry.id)).toEqual(["delivery-status", "delay-notes"]);
  });

  it("only suggests ideas for departments the company has", () => {
    const s = suggestFor({ industry: "software", departments: [{ name: "Engineering", people: 10 }] });
    expect(s.length).toBeGreaterThan(0);
    expect(s.every((x) => x.entry.departments.includes("Engineering"))).toBe(true);
  });

  it("estimates hours from the department's headcount, and leaves them out without one", () => {
    const [withPeople] = suggestFor({ industry: "logistics", departments: [{ name: "Logistics", people: 10 }] });
    expect(withPeople.hoursPerYear).toEqual([withPeople.entry.hoursPerPerson[0] * 10 * 46, withPeople.entry.hoursPerPerson[1] * 10 * 46]);
    expect(suggestFor({ industry: "logistics", departments: [] })[0].hoursPerYear).toBeNull();
  });

  it("never suggests what was added, dismissed or already exists", () => {
    const have = alreadyHave(useCases);
    expect(have).toEqual(expect.arrayContaining(["call-notes", "email-drafts", "invoice-coding", "meeting-minutes"]));
    const ids = suggestFor({ industry: "wholesale", departments: [], exclude: [...have, "quote-drafts"], limit: 20 }).map((x) => x.entry.id);
    expect(ids).not.toContain("call-notes");
    expect(ids).not.toContain("quote-drafts");
  });

  it("flags ideas that sit close to an AI Act line", () => {
    expect(LIBRARY.find((u) => u.id === "job-ads")?.riskNote).toMatch(/high-risk/);
  });
});

describe("ideaFromLibrary", () => {
  it("turns a library idea into a use case that hasn't been asked about yet", () => {
    const idea = ideaFromLibrary("delivery-status", [{ name: "Logistics", people: 8 }], "2026-11-03")!;
    expect(idea).toMatchObject({ id: "lib-delivery-status", team: "Logistics", status: "new", mentions: 0, interviewsInTeam: 0, origin: "library" });
    expect(idea.estHoursPerYear).toBe(Math.round(2 * 8 * 46 * 0.5));
  });
});

describe("guessIndustry", () => {
  it("reads the industry from words on the page", () => {
    expect(guessIndustry("Global freight, road and sea transport, warehousing")).toBe("logistics");
    expect(guessIndustry("Køb makeup i vores webshop med fri fragt til butik")).toBe("retail");
    expect(guessIndustry("Lorem ipsum")).toBeNull();
  });
});

describe("the Danish library", () => {
  it("covers every entry", () => {
    for (const entry of LIBRARY) expect(inLanguage(entry, "da").problem).not.toBe(entry.problem);
  });

  it("leaves other languages in English", () => {
    expect(inLanguage(LIBRARY[0], "sv").problem).toBe(LIBRARY[0].problem);
  });
});
