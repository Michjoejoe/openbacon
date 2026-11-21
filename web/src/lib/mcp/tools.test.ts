import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";
import type { McpCaller } from "./auth";
import { createBaconServer } from "./tools";

const admin: McpCaller = { userId: "m1", orgName: "Nordlys", role: "admin" };
const viewer: McpCaller = { ...admin, userId: "m2", role: "viewer" };

async function connect(caller: McpCaller) {
  const server = createBaconServer(caller, "https://bacon.test");
  const client = new Client({ name: "test", version: "0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  return client;
}

async function call(client: Client, name: string, args: Record<string, unknown> = {}) {
  const res = await client.callTool({ name, arguments: args });
  const text = (res.content as { type: string; text: string }[])[0].text;
  return { isError: !!res.isError, text, data: res.isError ? null : JSON.parse(text) };
}

describe("Bacon MCP server", () => {
  it("lists read tools as read-only and write tools as not", async () => {
    const { tools } = await (await connect(admin)).listTools();
    const byName = Object.fromEntries(tools.map((t) => [t.name, t]));
    expect(Object.keys(byName)).toEqual(
      expect.arrayContaining(["get_weekly_decisions", "list_ai_register", "list_use_cases", "ask_bacon", "search", "fetch", "decide", "submit_idea"]),
    );
    expect(byName.list_ai_register.annotations?.readOnlyHint).toBe(true);
    expect(byName.decide.annotations?.readOnlyHint).toBe(false);
  });

  it("filters the register like the app does", async () => {
    const { data } = await call(await connect(admin), "list_ai_register", { owner: "no" });
    expect(data.tools.length).toBeGreaterThan(0);
    expect(data.tools.every((t: { ownerName: string | null }) => !t.ownerName)).toBe(true);
    expect(data.tools[0].url).toMatch(/^https:\/\/bacon\.test\/register/);
  });

  it("never sends interview quotes", async () => {
    const { data } = await call(await connect(admin), "get_use_case_brief", { useCaseId: "u1" });
    expect(data.brief.pain.who).toBeTruthy();
    expect(data.brief.pain).not.toHaveProperty("quote");
  });

  it("hides interview counts for teams too small to stay anonymous", async () => {
    const { data } = await call(await connect(admin), "list_use_cases");
    for (const u of data.useCases) {
      if ("interviewsInTeam" in u) expect(u.interviewsInTeam).toBeGreaterThanOrEqual(5);
      else expect(u.evidence).toMatch(/Too few/);
    }
  });

  it("finds a use case with search and opens it with fetch", async () => {
    const client = await connect(admin);
    const { data } = await call(client, "search", { query: "notes" });
    const hit = data.results.find((r: { id: string }) => r.id.startsWith("use_case:"));
    expect(hit).toBeTruthy();
    const doc = await call(client, "fetch", { id: hit.id });
    expect(doc.data.title).toBe(hit.title);
    expect(doc.data.text).not.toContain('"quote"');
  });

  it("lets an admin decide, and stops a viewer", async () => {
    const no = await call(await connect(viewer), "decide", { decisionId: "d2", answer: "yes" });
    expect(no.isError).toBe(true);
    expect(no.text).toMatch(/Only admins/);

    const client = await connect(admin);
    const yes = await call(client, "decide", { decisionId: "d2", answer: "yes" });
    expect(yes.data.state).toBe("done");
    const { data } = await call(client, "get_weekly_decisions");
    expect(data.find((d: { id: string }) => d.id === "d2").state).toBe("done");

    expect((await call(client, "decide", { decisionId: "nope", answer: "no" })).isError).toBe(true);
  });

  it("adds a submitted idea as New without an owner", async () => {
    const client = await connect(viewer);
    const { data } = await call(client, "submit_idea", { title: "Minutes write themselves", description: "Someone types up every team meeting by hand.", team: "HR" });
    expect(data).toMatchObject({ status: "new", ownerName: null, team: "HR" });
    expect((await call(client, "submit_idea", { title: "Odd one", description: "A team that does not exist.", team: "Space" })).isError).toBe(true);
  });

  it("answers Ask Bacon without an API key", async () => {
    const { data } = await call(await connect(admin), "ask_bacon", { question: "Which tools have no owner?" });
    expect(data.answer).toBeTruthy();
  });
});
