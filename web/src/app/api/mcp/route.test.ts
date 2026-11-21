import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST } from "./route";

const rpc = (body: unknown, token?: string) =>
  new Request("https://bacon.test/api/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });

describe("/api/mcp", () => {
  beforeEach(() => {
    process.env.MCP_DEV_TOKEN = "dev-secret";
  });
  afterEach(() => {
    delete process.env.MCP_DEV_TOKEN;
  });

  it("asks for sign-in without a valid token", async () => {
    const res = await POST(rpc({ jsonrpc: "2.0", id: 1, method: "tools/list" }, "wrong"));
    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toMatch(/^Bearer/);
  });

  it("refuses every call when no dev token is configured", async () => {
    delete process.env.MCP_DEV_TOKEN;
    expect((await POST(rpc({ jsonrpc: "2.0", id: 1, method: "tools/list" }, "dev-secret"))).status).toBe(401);
  });

  it("initializes and calls a tool over HTTP", async () => {
    const init = await POST(
      rpc(
        { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "0" } } },
        "dev-secret",
      ),
    );
    expect(init.status).toBe(200);
    expect((await init.json()).result.serverInfo.name).toBe("bacon");

    const res = await POST(rpc({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "get_weekly_decisions", arguments: {} } }, "dev-secret"));
    const body = await res.json();
    const decisions = JSON.parse(body.result.content[0].text);
    expect(decisions).toHaveLength(3);
    expect(decisions[0].url).toBe("https://bacon.test/");
  });
});
