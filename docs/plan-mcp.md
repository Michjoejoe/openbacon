# Plan: Bacon som MCP-server for Claude, ChatGPT og Microsoft Copilot

## Kontekst
Ledere og AI-ejere i kundeorganisationerne bruger allerede Claude, ChatGPT eller Copilot hver dag. I stedet for at de skal åbne Bacon, skal de kunne spørge Bacon fra deres egen assistent: "Hvad er ugens tre beslutninger?", "Hvilke AI-værktøjer har høj risiko?", "Godkend piloten for kundeservice". Én fjern MCP-server (Streamable HTTP + OAuth 2.1) dækker alle tre klienter.

Beslutninger (fra brugeren):
- **Omfang v1:** læsning plus sikre handlinger (godkend/afvis beslutninger, spørg Bacon, indsend idé)
- **Brugere:** ledere og admins i kundeorganisationer
- **Hosting:** en route i Next.js-appen på Vercel EU

**Vigtig forudsætning:** Supabase er ikke koblet på appen endnu. Der er ingen auth, ingen middleware, og al data kommer fra `web/src/lib/demo-data.ts` via `web/src/lib/data.ts`. MCP med rigtig OAuth afhænger af trin 2 i byggerækkefølgen (Supabase Auth + datalag). Planen bygger derfor MCP-kernen mod `data.ts` nu og sætter OAuth på, når Supabase Auth er på plads.

## Arkitektur
```
Claude / ChatGPT / Copilot
        │  Streamable HTTP + Bearer-token
        ▼
web/src/app/api/mcp/route.ts         ← mcp-handler (Vercel) + @modelcontextprotocol/sdk
        │  verificerer token (Supabase JWKS) → user_id → members → org_id, role
        ▼
web/src/lib/mcp/tools.ts             ← tool-register, zod-skemaer, guards
        │
        ▼
web/src/lib/data.ts (→ Supabase med brugerens token, så RLS gælder)
```
Supabase Auth bruges som OAuth 2.1-autorisationsserver (OAuth Server med dynamic client registration og PKCE). Så får vi ikke en ekstra auth-stak, og RLS-politikkerne (`is_member`, `is_admin` i `supabase/migrations/20261102000000_init.sql`) beskytter også MCP-kald.

## Tools (v1)
Alle navne, beskrivelser og output er på engelsk. Hvert svar har kilder, som i `askClaude`.

| Tool | Type | Genbruger |
|---|---|---|
| `get_weekly_decisions` | read | `getWeeklyDecisions` |
| `list_ai_register` (filter: risk, owner, team) | read | `getTools` + `parseRegisterView`/`applyRegisterView` i `lib/views.ts` |
| `list_use_cases` (filter: status, team) | read | `getUseCases` + `parseIdeasView`/`applyIdeasView` |
| `get_use_case_brief` | read | `getBrief` |
| `get_dashboard` | read | `getDashboard`, `getKeyFigures` |
| `list_teams` | read | `getTeams` (kun teamniveau) |
| `ask_bacon` | read | `askClaude` i `lib/ask-agent.ts` + `buildContext` i `lib/ask.ts` |
| `search` / `fetch` | read | ChatGPT-kompatible wrappers over register, use cases og briefs |
| `decide` (approve / reject / snooze på en beslutning) | write, kun admin | ny `setDecisionState` i `data.ts` |
| `submit_idea` | write | ny `createUseCase` i `data.ts` |

Annotationer: read-tools får `readOnlyHint: true`. Write-tools får `destructiveHint: false`, `idempotentHint: true`, så klienterne beder om bekræftelse. Intet tool sætter noget i drift (hård regel).

## Faser

### Fase 0 – forudsætninger (del af trin 2 i byggerækkefølgen)
- Supabase Auth med Entra og Google, og `data.ts` skiftet til Supabase.
- Slå Supabase OAuth Server til: DCR, PKCE, refresh tokens. Consent-side i appen: `web/src/app/(auth)/oauth/consent/page.tsx` (viser klientens navn, organisation og scopes, sort pille "Allow access").
- Migration: `organizations.mcp_enabled boolean default false` (admin slår til) og tabellen `mcp_audit(org_id, user_id, tool, client, created_at)` uden argumenter med persondata.

### Fase 1 – MCP-kerne på demodata
- Afhængigheder i `web/`: `@modelcontextprotocol/sdk`, `mcp-handler`, `zod`.
- `web/src/lib/mcp/tools.ts`: tool-register, zod-skemaer, `formatResult` (tekst + struktureret JSON).
- `web/src/lib/mcp/guards.ts`: `assertTeamLevel` (afvis resultater for grupper under `organizations.min_group_size`, ingen person-id i output), `assertAdmin` til write-tools.
- `web/src/app/api/mcp/route.ts`: GET/POST/DELETE via `createMcpHandler`. I dev accepteres en `MCP_DEV_TOKEN` fra `.env.local`, så vi kan teste i Claude og MCP Inspector før Supabase.
- Tests: `web/src/lib/mcp/tools.test.ts` (vitest) for filtre, guards og at intet output indeholder person-id.

### Fase 2 – OAuth og organisation
- `web/src/app/.well-known/oauth-protected-resource/route.ts` (RFC 9728) peger på Supabase som autorisationsserver.
- `withMcpAuth` verificerer JWT mod Supabase JWKS, tjekker `aud` = MCP-URL'en (ChatGPT sender `resource`), slår `members` op → `org_id`, `role`. 401 med `WWW-Authenticate`-header, når token mangler.
- Supabase-klienten i tools oprettes med brugerens token, så RLS gælder. Ingen service-role-nøgle i MCP-stien.
- Brugere med flere organisationer: valgfrit `org`-argument, ellers standardorganisationen.
- Ratebegrænsning pr. bruger (fx 60 kald/min), og `ask_bacon` tæller med i kundens Claude-forbrug.

### Fase 3 – klienter
- **Claude:** custom connector med URL `https://<app>/api/mcp`. Virker med DCR direkte. Senere: ansøg om plads i Claudes connector-katalog.
- **ChatGPT:** app/connector i developer mode på Business/Enterprise. Kræver `search` + `fetch`, `resource`-parameteren og `offline_access`/refresh tokens. Workspace-admin publicerer den til organisationen.
- **Microsoft Copilot:**
  - *Copilot Studio:* tilføj MCP-tool med URL og OAuth 2.0 (DCR, eller manuel klient), og publicer agenten til Teams/M365 Copilot.
  - *M365 Copilot declarative agent:* manifest i `integrations/copilot/` bygget med Microsoft 365 Agents Toolkit, MCP-plugin med OAuth. Bemærk: plugins virker kun i declarative agents, ikke i basis-Copilot.
- Kort opsætningsguide pr. klient i `docs/mcp.md` og en side i appen under Settings → Integrations ("Connect your assistant") med URL og kopiknap. Kun admin kan slå MCP til.

### Fase 4 – compliance og drift
- `docs/ai-act.md` + DPA: når MCP er slået til, sendes Bacon-data til kundens egen assistent (Anthropic, OpenAI eller Microsoft). Det er kundens valg og databehandler, ikke Bacons. Derfor står `mcp_enabled` som standard på fra, med tydelig tekst ved aktivering.
- Ingen interviewcitater eller transskriptioner gennem MCP. Kun aggregerede fund på teamniveau.
- `mcp_audit` vises for admins under Settings, så de kan se, hvilke klienter der har adgang, og tilbagekalde dem.

## Kritiske filer
- Ny: `web/src/app/api/mcp/route.ts`, `web/src/lib/mcp/{tools,guards,auth}.ts`, `web/src/app/.well-known/oauth-protected-resource/route.ts`, `web/src/app/(auth)/oauth/consent/page.tsx`, `supabase/migrations/<dato>_mcp.sql`, `docs/mcp.md`, `integrations/copilot/`
- Ændres: `web/src/lib/data.ts` (`setDecisionState`, `createUseCase`), `web/package.json`, `web/.env.example` (`MCP_DEV_TOKEN`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`), `docs/prd.md` (MCP som fase 1-milepæl)

## Verifikation
1. `npx tsc --noEmit` og `npm run lint` i `web/` (ikke `next build`, det ødelægger dev-serveren) og `npx vitest run src/lib/mcp`.
2. MCP Inspector (`npx @modelcontextprotocol/inspector`) mod `http://localhost:3000/api/mcp` med dev-token: list tools, kald hvert tool, tjek at `decide` afvises for en viewer.
3. OAuth-flow på et Vercel preview: Inspectorens OAuth-tilstand → DCR → consent → token → tool-kald. Tjek at en bruger fra org A ikke kan se data fra org B.
4. Ende til ende: tilføj connectoren i Claude, ChatGPT developer mode og Copilot Studios testrude, og spørg "What are this week's three decisions?" i alle tre.
