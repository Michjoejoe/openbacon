# PRD: Bacon MVP (fase 1)

*Version 0.1 · 2 november 2026 · Ejer: Michael*

## 1. Mål

Give en nyansat AI-lead sit første aha-øjeblik på én dag: et overblik over virksomhedens AI-forbrug og en rangeret liste over use cases fra medarbejderne, samlet på én forside med "ugens tre beslutninger".

**Succes for MVP**
- En AI-lead kan gå fra login til første scan på under 10 minutter.
- Mindst 60 % af inviterede medarbejdere gennemfører interviewet.
- 3 betalte pilots inden for 90 dage efter lancering.

## 2. Scope

**Med i fase 1 (uge 1–4)**
1. Login og onboarding (Microsoft Entra eller Google)
2. **Opdag:** scan af regnskab og log-in
3. **Lyt:** stemmeinterview via link, analyse til use cases
4. **Register light:** liste over værktøjer og use cases med ejer og status
5. **Forsiden:** ugens tre beslutninger
6. **Byggebrief:** genereret brief til en valgt use case
7. **Spørg Bacon:** spørgsmål i fri tekst med svar og kilde

**Ikke med i fase 1**
- Måling af adoption via admin-API'er (fase 2)
- Fuld AI Act-dokumentation og art. 50-tekster (fase 2, dog simpel klassificering i fase 1)
- Månedsrapport (fase 2)
- Kurser og AI-gateway (fase 3)
- Integrationer til byggeværktøjer (fase 2)
- Browserudvidelse (senere)

## 3. Brugere

| Rolle | Adgang |
|---|---|
| AI-lead (admin) | Alt. Forbinder kilder, sender interviews, godkender |
| Leder / DPO (viewer) | Læser register og forside |
| Medarbejder | Ingen konto. Kun interview-link |
| Partner (bureau) | Adgang til kundens organisation, som kunden kan trække tilbage. Kun teamniveau. Partnerkonsol kommer i fase 2 |

## 4. Funktionelle krav

### 4.1 Onboarding
- F1. Log ind med Microsoft (Entra) eller Google via Supabase Auth.
- F2. Opret organisation: navn, antal ansatte, land, sprog.
- F3. Trin-for-trin forbindelse af kilder med tydelig status. Kan springes over.

### 4.2 Opdag
- F4. **Regnskab:** forbind e-conomic (først), derefter Dinero og Uniconta. Hent bilag og leverandører de seneste 12 måneder.
- F5. Genkend AI-leverandører ud fra en vedligeholdt liste (fx OpenAI, Anthropic, Midjourney, Microsoft Copilot, Notion AI, Jasper, ElevenLabs). Listen ligger i databasen og kan udvides.
- F6. **Log-in:** forbind Microsoft Entra (Graph: enterprise apps og OAuth-samtykker) og Google Workspace (tredjepartsapps med adgang). Find AI-apps og antal brugere pr. app.
- F7. Saml fund til værktøjer: navn, leverandør, kilde(r), månedlig udgift, antal betalinger/kort, antal brugere, om det har adgang til firmadata.
- F8. Markér "uden ejer", "spredt betaling" og "mulige persondata".
- F9. Vis scanresultat som "23 værktøjer, 7 uden ejer, 3 med persondata".

### 4.3 Lyt
- F10. AI-lead vælger teams og sender interview-link via Teams, Slack eller mail (mail i MVP, Teams og Slack hvis tid).
- F11. Linket åbner som mobil web uden login. Samtykketekst og oplysning om, at det er en AI, vises før start.
- F12. Stemmeagent gennemfører 15–20 minutters samtale på dansk (svensk og norsk hvis tid). Spørger ind til opgaver, tidsforbrug og hvorfor trin stadig er manuelle.
- F13. Agenten opsummerer til sidst og beder medarbejderen bekræfte.
- F14. Transskription gemmes; persondata og navne fjernes. Kun team kobles til svaret.
- F15. Analyse: uddrag opgaver, tidsforbrug og forslag; saml på tværs af interviews til use cases med estimeret tidsbesparelse pr. år, antal nævnelser og team.
- F16. Use cases lander i idé-pipelinen med status "Ny".
- **Hårdt krav:** Agenten analyserer kun indholdet af det, der siges. Ingen analyse af stemmeleje, tonefald eller følelser (forbudt efter AI Act art. 5). Ingen resultater pr. person.

### 4.4 Register light
- F17. Liste over værktøjer og use cases med felterne: navn, type, ejer, team, kilde, status, foreslået risikoklasse, forventet værdi.
- F18. Bacon foreslår ejer og risikoklasse (forbudt / højrisiko / art. 50 / minimal) med begrundelse. AI-lead godkender eller retter.
- F19. HR-alarm: markér værktøjer brugt til rekruttering, vurdering, opgavefordeling eller overvågning af medarbejdere.

### 4.5 Forsiden: ugens tre beslutninger
- F20. Hver mandag udvælges op til tre beslutningskort fra: nye use cases, forbrug der kan samles, værktøjer uden ejer, compliance-huller.
- F21. Kortet viser tag, titel (resultat i 4–5 ord), bevis (én sætning med tal og kilde), værdi og én handling.
- F22. Handlinger: Start pilot, Se forslag, Tildel ejer, Indsæt tekst, Afvis. Afviste kort forsvinder og bruges til at forbedre forslagene.
- F23. Nøgletal under kortene: værktøjer fundet, uden ejer, interviews gennemført, estimeret tid sparet.

### 4.6 Byggebrief
- F24. Fra en use case: generér brief med problem, systemer og data, brugere, succesmål, hvad løsningen ikke må røre, og foreslået bygger (n8n/Make/Power Automate, Lovable, Claude Code, Copilot Studio).
- F25. Brief kan kopieres som markdown. Pilot får ejer og evalueringsdato.

### 4.7 Spørg Bacon
- F26. Fri tekst-felt på forsiden. Svar bygger kun på organisationens data og viser kilder (interview, bilag, app).

## 5. Ikke-funktionelle krav

- **Hosting:** Vercel og Supabase i EU-region. Al persondata i EU.
- **Sikkerhed:** Row-level security pr. organisation. Tokens til regnskab og log-in krypteret. Mindst mulige scopes, read-only.
- **Privatliv:** Interviews anonymiseres før analyse; rå lyd slettes efter transskription (opbevaringstid konfigurerbar, standard 0 dage). Ingen målinger pr. person.
- **AI Act for Bacon selv:** Stemmeagenten oplyser altid, at den er AI (art. 50). Ingen følelsesgenkendelse (art. 5). Kun teamniveau, så Bacon ikke bliver et højrisikosystem til medarbejderovervågning.
- **Sprog:** UI på dansk og engelsk fra start. Interviews dansk først.
- **Tilgængelighed:** WCAG 2.1 AA. Kontrast 4.5:1, rigtige knapper og labels, tastaturnavigation.
- **Ydelse:** Forsiden loader på under 2 sekunder. Scan kører som baggrundsjob med fremdrift ("Bacon snuser i regnskabet …").

## 6. Datamodel (første udkast)

```
partners (id, name, level: partner|pro, brand_name, created_at)                      -- fase 1: oprettes manuelt
organizations (id, name, size, country, locale, partner_id null, created_at)          -- kunden ejer organisationen
members (id, org_id, user_id, role: admin|viewer)
teams (id, org_id, name)
connections (id, org_id, provider: economic|dinero|uniconta|entra|google, status, scopes, encrypted_token, last_sync_at)
ai_vendors (id, name, domains[], billing_patterns[], category, default_risk_hint)
tools (id, org_id, vendor_id, name, owner_member_id, monthly_cost, payment_count, user_count, has_data_access, personal_data_flag, risk_class, risk_reason, status)
tool_sources (id, tool_id, source: accounting|login|manual, ref, seen_at)
interviews (id, org_id, team_id, status: sent|started|completed, language, sent_at, completed_at)
interview_findings (id, interview_id, task, minutes_per_week, why_manual, suggestion)   -- ingen person-id
use_cases (id, org_id, team_id, title, description, est_hours_per_year, mentions, status: new|pilot|rolled_out|stopped|rejected, owner_member_id, risk_class)
pilots (id, use_case_id, owner_member_id, builder, brief_md, evaluate_at, outcome)
decisions (id, org_id, week, kind, ref_type, ref_id, title, evidence, value_label, action, state: open|done|dismissed)
```

## 7. Tech stack

- **Frontend:** Next.js (App Router), TypeScript, Tailwind med Bacons tokens fra design v2 (`design-system/v2/tokens.css`).
- **Backend:** Supabase (Postgres, RLS, Auth med Entra og Google, edge functions til jobs og cron).
- **AI:** Claude via API til analyse af interviews, klassificering, beslutningskort, byggebriefs og Spørg Bacon. Tale-API til tale-til-tekst og tekst-til-tale i interviewet.
- **Integrationer:** e-conomic REST API, Microsoft Graph, Google Admin SDK.
- **Jobs:** Supabase cron til ugentlige beslutninger og synk af kilder.

## 8. Milepæle

| Uge | Leverance |
|---|---|
| 1 | Next.js + Supabase, auth, organisation, designsystem i kode, forside med testdata |
| 2 | e-conomic og Entra, leverandørgenkendelse, scanresultat |
| 3 | Interview-link, stemmeagent på dansk, transskription og anonymisering |
| 4 | Analyse til use cases, beslutningskort, byggebrief, Spørg Bacon, pilotklar demo |

## 9. Fase 2 og 3 (kort)

- **Fase 2 (måned 2–3):** fuldt register med AI Act-klassificering, art. 50-tjek og tekster, art. 4-log, adoption fra Copilot/ChatGPT Enterprise/Claude admin-API'er, forbrug, månedsrapport, boardpakke, DPO-overblik, partnerkonsol med co-branding og partnerfakturering, opfølgningsinterviews, Teams- og Slack-bot.
- **Fase 3:** kurser, højrisikopakke (art. 26) klar før 2. december 2027, regelovervågning, intern AI-gateway.

## 10. Åbne tekniske spørgsmål

- Hvilke data giver e-conomic, Dinero og Uniconta via API om bilag og leverandører?
- Hvilke Graph-scopes kræves for enterprise apps og samtykker, og hvad vil en IT-afdeling godkende?
- Hvilken tale-API giver bedst dansk kvalitet og lav latenstid, og kan den køre i EU?
- Hvordan anonymiseres interviews robust, før de sendes til analyse?
