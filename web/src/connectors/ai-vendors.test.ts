import { describe, expect, it } from "vitest";
import { matchApp, matchPayment } from "./ai-vendors";
import type { FoundApp } from "./types";

const app = (name: string, domains: string[] = []): FoundApp => ({
  externalId: name,
  name,
  publisher: null,
  domains,
  userCount: 1,
  usersByDepartment: {},
  scopes: [],
  hasDataAccess: false,
});

describe("matchApp", () => {
  it("matches on domain, including subdomains", () => {
    expect(matchApp(app("Some app", ["https://app.fireflies.ai/login"]))?.name).toBe("Fireflies");
  });

  it("does not match a domain that only ends with the same letters", () => {
    expect(matchApp(app("Fake", ["https://notopenai.com"]))).toBeNull();
  });

  it("falls back to whole words in the name", () => {
    expect(matchApp(app("Notion AI"))?.name).toBe("Notion");
    expect(matchApp(app("Promotion planner"))).toBeNull();
  });
});

describe("matchPayment", () => {
  it("recognises card statement text", () => {
    expect(matchPayment({ externalId: "1", vendorText: "OPENAI *CHATGPT SUBSCR", amount: 180, currency: "DKK", date: "2026-10-01" })?.name).toBe("OpenAI");
  });
});
