import "server-only";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { buildContext, exampleAnswer, type AskData } from "../ask";
import { askClaude } from "../ask-agent";
import {
  createUseCase,
  getBrief,
  getDashboard,
  getDecisionState,
  getKeyFigures,
  getTeams,
  getTools,
  getUseCases,
  getWeeklyDecisions,
  riskLabels,
  setDecisionState,
} from "../data";
import { briefs } from "../demo-data";
import { IDEA_STATUSES, IDEAS_DEFAULT, RISK_ORDER, REGISTER_DEFAULT, applyIdeasView, applyRegisterView } from "../views";
import type { McpCaller } from "./auth";
import { ForbiddenError, assertAdmin, shareableBrief, teamLevelUseCase } from "./guards";

// Bacon as an MCP server: the same data as the app, for the AI lead's own assistant.
// One server per request; the caller decides what they may see and do.

const READ = { readOnlyHint: true, openWorldHint: false } as const;
const WRITE = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;

const json = (data: unknown): CallToolResult => ({ content: [{ type: "text", text: JSON.stringify(data, null, 2) }] });
const fail = (message: string): CallToolResult => ({ content: [{ type: "text", text: message }], isError: true });

async function askData(): Promise<AskData> {
  const [dashboard, useCases, tools] = await Promise.all([getDashboard(), getUseCases(), getTools()]);
  return { dashboard, useCases, tools, briefs };
}

export function createBaconServer(caller: McpCaller, appUrl: string) {
  const server = new McpServer(
    { name: "bacon", title: "Bacon", version: "0.1.0" },
    {
      instructions: `Bacon is the AI office for ${caller.orgName}: use cases from employee interviews, the AI register (tools found in the books and logins), weekly decisions and value. All interview data is at team level. Cite numbers with their source, and link to Bacon with the url fields.`,
    },
  );
  const link = (path: string) => new URL(path, appUrl).toString();

  // Every call is logged without its arguments, so the log never holds what was asked.
  const run =
    <A,>(name: string, fn: (args: A) => Promise<CallToolResult>) =>
    async (args: A) => {
      console.info(`[mcp] ${name} user=${caller.userId} role=${caller.role}`);
      try {
        return await fn(args);
      } catch (error) {
        if (error instanceof ForbiddenError) return fail(error.message);
        console.error(`[mcp] ${name}`, error);
        return fail("Bacon couldn't do that right now. Try again in a moment.");
      }
    };

  /* Read ----------------------------------------------------------------------- */

  server.registerTool(
    "get_weekly_decisions",
    {
      title: "This week's decisions",
      description: "The three decisions Bacon suggests for the AI lead this week, with evidence and value.",
      annotations: READ,
    },
    run("get_weekly_decisions", async () => {
      const decisions = await getWeeklyDecisions();
      return json(
        await Promise.all(
          decisions.map(async (d) => ({ ...d, state: await getDecisionState(d.id), url: link("/") })),
        ),
      );
    }),
  );

  server.registerTool(
    "list_ai_register",
    {
      title: "AI register",
      description: "AI tools found in the books, logins or added by hand, with owner, cost and AI Act risk class. Most urgent first.",
      inputSchema: {
        risk: z.array(z.enum(RISK_ORDER as [string, ...string[]])).optional().describe("Only these risk classes"),
        owner: z.enum(["any", "yes", "no"]).optional().describe("Filter on whether the tool has an owner"),
        team: z.string().optional().describe("Department name, e.g. Sales"),
        personalData: z.boolean().optional().describe("Only tools that handle personal data"),
        q: z.string().max(100).optional().describe("Search in name, vendor and department"),
      },
      annotations: READ,
    },
    run("list_ai_register", async (args: { risk?: string[]; owner?: "any" | "yes" | "no"; team?: string; personalData?: boolean; q?: string }) => {
      const view = {
        ...REGISTER_DEFAULT,
        risks: (args.risk ?? []) as typeof REGISTER_DEFAULT.risks,
        owner: args.owner ?? "any",
        depts: args.team ? [args.team] : [],
        personal: args.personalData ?? false,
        q: args.q ?? "",
      };
      const result = applyRegisterView(await getTools(), view);
      return json({
        total: result.total,
        shown: result.rows.length,
        withoutOwner: result.withoutOwner,
        monthlyCostDkk: result.monthlyCost,
        tools: result.rows.map((t) => ({ ...t, riskLabel: riskLabels[t.riskClass], url: link(`/register?q=${encodeURIComponent(t.name)}`) })),
      });
    }),
  );

  server.registerTool(
    "list_use_cases",
    {
      title: "Use cases",
      description: "Ideas for AI from employee interviews and the idea library, with estimated hours saved a year. Team level only.",
      inputSchema: {
        status: z.enum(["all", ...IDEA_STATUSES] as [string, ...string[]]).optional(),
        team: z.string().optional().describe("Department name, e.g. Sales"),
        q: z.string().max(100).optional().describe("Search in title, description and department"),
      },
      annotations: READ,
    },
    run("list_use_cases", async (args: { status?: string; team?: string; q?: string }) => {
      const view = { ...IDEAS_DEFAULT, status: (args.status ?? "all") as typeof IDEAS_DEFAULT.status, depts: args.team ? [args.team] : [], q: args.q ?? "" };
      const result = applyIdeasView(await getUseCases(), view);
      return json({
        total: result.total,
        estHoursPerYear: result.hours,
        useCases: result.rows.map((u) => ({ ...teamLevelUseCase(u), url: link(`/ideas/${u.id}`) })),
      });
    }),
  );

  server.registerTool(
    "get_use_case_brief",
    {
      title: "Use case brief",
      description: "The build brief for one use case: the problem, the fix, how to build it, cost, risk and the pilot plan.",
      inputSchema: { useCaseId: z.string().describe("Use case id, e.g. u1") },
      annotations: READ,
    },
    run("get_use_case_brief", async ({ useCaseId }: { useCaseId: string }) => {
      const entry = await getBrief(useCaseId);
      if (!entry) return fail(`No brief for use case ${useCaseId} yet.`);
      return json({ useCaseId, confirmedSections: entry.confirmed, brief: shareableBrief(entry.brief), url: link(`/ideas/${useCaseId}`) });
    }),
  );

  server.registerTool(
    "get_dashboard",
    {
      title: "Value and key figures",
      description: "Value delivered, hours saved, pipeline, AI spend and governance status for the organisation.",
      annotations: READ,
    },
    run("get_dashboard", async () => {
      const [keyFigures, data] = await Promise.all([getKeyFigures(), askData()]);
      return json({ keyFigures, ...buildContext(data).dashboard, url: link("/") });
    }),
  );

  server.registerTool(
    "list_teams",
    { title: "Departments", description: "The departments Bacon groups interviews and tools by.", annotations: READ },
    run("list_teams", async () => json(await getTeams())),
  );

  server.registerTool(
    "ask_bacon",
    {
      title: "Ask Bacon",
      description: "Ask Bacon a question in plain words about use cases, AI tools, costs, value or AI Act risk. Answers cite their sources.",
      inputSchema: { question: z.string().min(1).max(500) },
      annotations: READ,
    },
    run("ask_bacon", async ({ question }: { question: string }) => {
      const data = await askData();
      const answer = process.env.ANTHROPIC_API_KEY ? await askClaude(question, [], data, "en") : exampleAnswer(question, data, "en");
      return json(answer);
    }),
  );

  // search and fetch follow the shape ChatGPT expects for connectors and deep research.
  server.registerTool(
    "search",
    {
      title: "Search Bacon",
      description: "Search use cases and AI tools. Returns ids to pass to fetch.",
      inputSchema: { query: z.string().max(100) },
      annotations: READ,
    },
    run("search", async ({ query }: { query: string }) => {
      const [tools, useCases] = await Promise.all([
        getTools().then((rows) => applyRegisterView(rows, { ...REGISTER_DEFAULT, q: query }).rows),
        getUseCases().then((rows) => applyIdeasView(rows, { ...IDEAS_DEFAULT, q: query }).rows),
      ]);
      const results = [
        ...useCases.map((u) => ({ id: `use_case:${u.id}`, title: u.title, url: link(`/ideas/${u.id}`) })),
        ...tools.map((t) => ({ id: `tool:${t.id}`, title: `${t.name} (${t.team})`, url: link(`/register?q=${encodeURIComponent(t.name)}`) })),
      ];
      return json({ results });
    }),
  );

  server.registerTool(
    "fetch",
    {
      title: "Fetch from Bacon",
      description: "Get one use case or AI tool by the id search returned, e.g. use_case:u1 or tool:t1.",
      inputSchema: { id: z.string() },
      annotations: READ,
    },
    run("fetch", async ({ id }: { id: string }) => {
      const [kind, key] = id.split(":");
      if (kind === "use_case") {
        const u = (await getUseCases()).find((x) => x.id === key);
        if (!u) return fail(`No use case ${id}.`);
        const entry = await getBrief(u.id);
        const url = link(`/ideas/${u.id}`);
        const doc = { ...teamLevelUseCase(u), brief: entry ? shareableBrief(entry.brief) : null };
        return json({ id, title: u.title, text: JSON.stringify(doc), url, metadata: { type: "use_case", team: u.team } });
      }
      if (kind === "tool") {
        const t = (await getTools()).find((x) => x.id === key);
        if (!t) return fail(`No tool ${id}.`);
        const url = link(`/register?q=${encodeURIComponent(t.name)}`);
        return json({ id, title: t.name, text: JSON.stringify(t), url, metadata: { type: "tool", team: t.team } });
      }
      return fail("Ids look like use_case:u1 or tool:t1.");
    }),
  );

  /* Write: safe actions only. Nothing here puts AI into production. -------------- */

  server.registerTool(
    "decide",
    {
      title: "Decide on a weekly decision",
      description: "Say yes or no to one of this week's decisions. Yes marks it done; no dismisses it. Admins only.",
      inputSchema: {
        decisionId: z.string().describe("Id from get_weekly_decisions, e.g. d1"),
        answer: z.enum(["yes", "no"]),
      },
      annotations: WRITE,
    },
    run("decide", async ({ decisionId, answer }: { decisionId: string; answer: "yes" | "no" }) => {
      assertAdmin(caller);
      const state = answer === "yes" ? "done" : "dismissed";
      if (!(await setDecisionState(decisionId, state))) return fail(`No decision ${decisionId} this week.`);
      return json({ decisionId, state, url: link("/") });
    }),
  );

  server.registerTool(
    "submit_idea",
    {
      title: "Submit an idea",
      description: "Add an idea for AI to Bacon's list. It starts as New, without an owner, until the AI lead looks at it.",
      inputSchema: {
        title: z.string().min(3).max(80).describe("The result, e.g. 'Calls turn into notes'"),
        description: z.string().min(10).max(500).describe("The manual work today, in a sentence or two"),
        team: z.string().describe("Department name, e.g. Sales"),
      },
      annotations: { ...WRITE, idempotentHint: false },
    },
    run("submit_idea", async (args: { title: string; description: string; team: string }) => {
      const teams = await getTeams();
      if (!teams.includes(args.team)) return fail(`Unknown department. Use one of: ${teams.join(", ")}.`);
      const idea = await createUseCase(args);
      return json({ ...idea, url: link(`/ideas/${idea.id}`) });
    }),
  );

  return server;
}
