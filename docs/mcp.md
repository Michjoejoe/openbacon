# MCP · Bacon in Claude, ChatGPT and Copilot

Leaders and AI leads can ask Bacon from the assistant they already use. One remote MCP server (Streamable HTTP) at `/api/mcp` serves all three.

## Status

| Phase | What | Status |
|---|---|---|
| 1 | MCP core on test data, dev token | Done |
| 0/2 | Supabase Auth as OAuth 2.1 server (DCR, PKCE, refresh tokens), consent page, `/.well-known/oauth-protected-resource`, RLS via the user's token | Waits for step 2 (Supabase) |
| 3 | Set up in Claude, ChatGPT and Copilot; "Connect your assistant" in Settings | After phase 2 |
| 4 | `organizations.mcp_enabled` (off by default), `mcp_audit`, DPA text | After phase 2 |

## Tools

Read: `get_weekly_decisions`, `list_ai_register`, `list_use_cases`, `get_use_case_brief`, `get_dashboard`, `list_teams`, `ask_bacon`, `search`, `fetch` (the last two in the shape ChatGPT expects).

Write (safe actions only, nothing goes into production): `decide` (admins only, yes → `done`, no → `dismissed`) and `submit_idea` (starts as New without an owner).

Code: `web/src/app/api/mcp/route.ts`, `web/src/lib/mcp/`.

## Rules that apply to MCP

- Team level only. Interview counts are hidden for teams with fewer than 5 interviews, and interview quotes never leave Bacon.
- Every call is logged with tool, user and role, never with its arguments.
- What MCP returns goes to the customer's own assistant vendor (Anthropic, OpenAI or Microsoft). That is the customer's choice, so MCP must be turned on by an admin.

## Try it locally

1. Set `MCP_DEV_TOKEN` in `web/.env.local` and restart `npm run dev`.
2. `npx @modelcontextprotocol/inspector`, transport Streamable HTTP, URL `http://localhost:3000/api/mcp`, header `Authorization: Bearer <token>`.
3. Set `MCP_DEV_ROLE=viewer` to check that `decide` is refused.

## Clients (phase 3)

- **Claude:** Settings → Connectors → Add custom connector, URL `https://<app>/api/mcp`. Signs in with OAuth and dynamic client registration.
- **ChatGPT:** developer mode on Business/Enterprise, add the app with the same URL. Needs `search`/`fetch`, the `resource` parameter in the token audience and refresh tokens.
- **Copilot Studio:** add a tool → Model Context Protocol → URL and OAuth 2.0, then publish the agent to Teams/Microsoft 365 Copilot.
- **Microsoft 365 Copilot declarative agent:** manifest in `integrations/copilot/`, built with the Microsoft 365 Agents Toolkit. Plugins only run in declarative agents, not in plain Copilot.

In-memory writes (`decide`, `submit_idea`) are lost on restart until step 2 writes them to Supabase.
