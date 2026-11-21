import { describe, expect, it } from "vitest";
import { formatDate, formatDkk, formatNumber, list, longDate, plural } from "./format";
import { fromAcceptLanguage, uiLocaleFor } from "./locales";

describe("formatting per language", () => {
  it("writes numbers and kroner the Danish way", () => {
    expect(formatNumber(12770, "da")).toBe("12.770");
    expect(formatDkk(12770, "da")).toBe("12.770 kr.");
  });

  it("keeps the English style", () => {
    expect(formatNumber(12770, "en")).toBe("12,770");
    expect(formatDkk(12770, "en")).toBe("DKK 12,770");
  });

  it("formats dates without shifting the day", () => {
    expect(longDate("2026-11-02", "en")).toBe("2 November");
    expect(longDate("2026-11-02", "da")).toBe("2. november");
    expect(formatDate("2026-11-02", "en")).toBe("2 Nov 2026");
  });

  it("joins lists in each language", () => {
    expect(list(["Sales", "Finance", "HR"], "en")).toBe("Sales, Finance and HR");
    expect(list(["Sales", "Finance", "HR"], "da")).toBe("Sales, Finance og HR");
  });

  it("picks singular or plural", () => {
    expect(plural(1, "answer", "answers")).toBe("answer");
    expect(plural(0, "svar", "svar")).toBe("svar");
  });
});

describe("choosing the language", () => {
  it("maps an organisation's language to the admin app's", () => {
    expect(uiLocaleFor("da")).toBe("da");
    expect(uiLocaleFor("sv")).toBe("en");
    expect(uiLocaleFor(null)).toBe("en");
  });

  it("reads the browser's preference", () => {
    expect(fromAcceptLanguage("da-DK,da;q=0.9,en;q=0.8")).toBe("da");
    expect(fromAcceptLanguage("nb-NO,en;q=0.5")).toBe("da");
    expect(fromAcceptLanguage("en-US,en;q=0.9")).toBe("en");
    expect(fromAcceptLanguage("de-DE")).toBeNull();
  });
});
