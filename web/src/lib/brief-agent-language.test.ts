import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { briefSystem } = await import("./brief-agent");

describe("brief language", () => {
  it("writes the free text in the organisation's language", () => {
    expect(briefSystem("da")).toContain("Write in Danish");
    expect(briefSystem("en")).toContain("Write in English");
  });

  it("keeps fixed choices in English, so the app can still read them", () => {
    expect(briefSystem("da")).toMatch(/fixed choice .* exactly as listed, in English/);
  });
});
