import { describe, expect, it } from "vitest";
import { chooseLocale } from "./choose";

describe("chooseLocale", () => {
  it("follows the person's own choice first", () => {
    expect(chooseLocale({ own: "en", org: "da" })).toBe("en");
    expect(chooseLocale({ own: "da", org: "sv" })).toBe("da");
  });

  it("falls back to the organisation's language", () => {
    expect(chooseLocale({ own: null, org: "da" })).toBe("da");
    expect(chooseLocale({ own: null, org: "fi", cookie: "da" })).toBe("en");
  });

  it("uses the cookie, then the browser, without an organisation", () => {
    expect(chooseLocale({ cookie: "da", acceptLanguage: "en-US" })).toBe("da");
    expect(chooseLocale({ acceptLanguage: "da-DK,da;q=0.9" })).toBe("da");
    expect(chooseLocale({ acceptLanguage: "de-DE" })).toBe("en");
  });

  it("ignores values it doesn't know", () => {
    expect(chooseLocale({ own: "xx", cookie: "fr" })).toBe("en");
  });
});
