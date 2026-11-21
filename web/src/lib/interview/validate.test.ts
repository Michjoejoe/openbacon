import { describe, expect, it } from "vitest";
import { INTERVIEW_LANGUAGES, isCard } from "./validate";

describe("isCard", () => {
  const card = { title: "Call notes", minutesPerWeek: 120, libraryId: null };

  it("accepts a normal card", () => {
    expect(isCard(card)).toBe(true);
  });

  it("rejects impossible or hostile values", () => {
    expect(isCard({ ...card, title: "  " })).toBe(false);
    expect(isCard({ ...card, title: "x".repeat(201) })).toBe(false);
    expect(isCard({ ...card, minutesPerWeek: -5 })).toBe(false);
    expect(isCard({ ...card, minutesPerWeek: Infinity })).toBe(false);
    expect(isCard({ ...card, minutesPerWeek: 168 * 60 + 1 })).toBe(false);
    expect(isCard({ ...card, libraryId: 7 })).toBe(false);
    expect(isCard(null)).toBe(false);
  });
});

describe("interview languages", () => {
  it("are the five Nordic and English", () => {
    expect([...INTERVIEW_LANGUAGES].sort()).toEqual(["da", "en", "fi", "no", "sv"]);
  });
});
