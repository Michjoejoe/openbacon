import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { middleware } from "./middleware";

const req = (path: string) => new NextRequest(new URL(path, "http://localhost:3000"));

describe("middleware", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("lets everything through in demo mode", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    const res = await middleware(req("/settings"));
    expect(res.headers.get("location")).toBeNull();
  });

  describe("with Supabase configured and no session", () => {
    const configure = () => {
      vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
      vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    };

    it("sends app pages to /login and keeps where they were going", async () => {
      configure();
      const res = await middleware(req("/oauth/consent?authorization_id=abc"));
      const location = new URL(res.headers.get("location")!);
      expect(location.pathname).toBe("/login");
      expect(location.searchParams.get("next")).toBe("/oauth/consent?authorization_id=abc");
    });

    it("answers API calls with 401", async () => {
      configure();
      expect((await middleware(req("/api/company"))).status).toBe(401);
    });

    it("leaves interview links, shared views and MCP alone", async () => {
      configure();
      for (const path of ["/i/abc", "/share/overview", "/api/mcp", "/login"]) {
        expect((await middleware(req(path))).headers.get("location"), path).toBeNull();
      }
    });
  });
});
