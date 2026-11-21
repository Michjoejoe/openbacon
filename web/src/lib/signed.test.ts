import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { sign, verify } = await import("./signed");

describe("signed values", () => {
  beforeEach(() => vi.stubEnv("GRANT_SIGNING_SECRET", "test-secret"));
  afterEach(() => vi.unstubAllEnvs());

  it("reads back what it signed", () => {
    const value = { orgId: "org-1", grant: { tenantId: "t-1" } };
    expect(verify(sign(value)!)).toEqual(value);
  });

  it("rejects an edited value", () => {
    const signed = sign({ orgId: "org-1" })!;
    const [, sig] = signed.split(".");
    const forged = `${Buffer.from(JSON.stringify({ orgId: "org-2" })).toString("base64url")}.${sig}`;
    expect(verify(forged)).toBeNull();
  });

  it("rejects an unsigned cookie from before", () => {
    expect(verify(JSON.stringify({ tenantId: "t-1" }))).toBeNull();
  });

  it("does nothing without a secret", () => {
    vi.stubEnv("GRANT_SIGNING_SECRET", "");
    vi.stubEnv("ENTRA_CLIENT_SECRET", "");
    expect(sign({ a: 1 })).toBeNull();
  });
});
