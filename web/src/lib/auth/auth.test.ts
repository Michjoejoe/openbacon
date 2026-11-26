import { describe, expect, it } from "vitest";
import { emailDomain, nameFromDomain, workDomain } from "./domain";
import { isPublicPath, safeNext } from "./routes";

describe("isPublicPath", () => {
  it("leaves interview links, shared views, MCP and the sign-in flow open", () => {
    for (const path of ["/i/abc123", "/p/k3y", "/share/programme/k3y", "/share/overview", "/share/use-case/u1", "/api/mcp", "/login", "/auth/callback", "/auth/logout"]) {
      expect(isPublicPath(path), path).toBe(true);
    }
  });

  it("protects the app, onboarding and the OAuth consent page", () => {
    for (const path of ["/", "/ideas", "/settings", "/onboarding", "/programmes", "/programmes/new", "/oauth/consent", "/api/company", "/interviews", "/shared", "/loginx"]) {
      expect(isPublicPath(path), path).toBe(false);
    }
  });
});

describe("safeNext", () => {
  it("keeps same-site paths with their query", () => {
    expect(safeNext("/oauth/consent?authorization_id=abc")).toBe("/oauth/consent?authorization_id=abc");
    expect(safeNext("/ideas")).toBe("/ideas");
  });

  it("refuses other sites and loops", () => {
    for (const next of ["https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "/\n/evil.example", "/\r//evil.example", "/%2F/evil.example".replace("%2F", "/"), "/login", "/auth/callback", "", null, undefined]) {
      expect(safeNext(next)).toBe("/");
    }
  });
});

describe("work domains", () => {
  it("reads the domain from an email", () => {
    expect(emailDomain(" Sofie@Nordlys.DK ")).toBe("nordlys.dk");
    expect(emailDomain("not-an-email")).toBeNull();
  });

  it("never treats consumer mail as a company", () => {
    expect(workDomain("someone@gmail.com")).toBeNull();
    expect(workDomain("someone@hotmail.dk")).toBeNull();
    expect(workDomain("sofie@nordlys.dk")).toBe("nordlys.dk");
  });

  it("suggests a company name from the domain", () => {
    expect(nameFromDomain("nordlys.dk")).toBe("Nordlys");
    expect(nameFromDomain("mail.blue-harbour.se")).toBe("Blue Harbour");
  });
});

describe("invite links", () => {
  it("need a sign-in, then land back on the invite", () => {
    expect(isPublicPath("/invite/abc")).toBe(false);
    expect(safeNext("/invite/abc")).toBe("/invite/abc");
  });
});
