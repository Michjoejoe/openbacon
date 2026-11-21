# CLAUDE.md · Bacon

Bacon er et system til AI-transformation for virksomheder med 50–500 ansatte i Norden. Det interviewer medarbejdere med en stemmeagent, finder AI-forbrug i regnskab og log-in, udfylder AI-registret og måler værdien. Mennesker godkender, retter eller siger nej.

## Læs først

1. `docs/prd.md` – hvad der skal bygges i fase 1, datamodel og milepæle
2. `design-system/v2/README.md` – principper, logo, maskot og farvernes betydning
3. `design-v2/app-screens/App-1-Home.html` – facit for den mørke app (App-2 til App-5 for de andre skærme)
4. `docs/ai-act.md` – regler, som både kunderne og Bacon selv skal overholde

## Stack

- Appen ligger i `web/`. Kør `npm run dev` der. Maskot og scener kopieres fra `design-system/v2/assets/` ved start (`npm run sync:assets`).

- Next.js (App Router) + TypeScript + Tailwind
- Tailwind bruger `design-system/v2/tailwind.preset.js`; globale styles importerer `design-system/v2/tokens.css`
- Supabase i EU-region: Postgres med row-level security pr. organisation, Auth med Microsoft Entra og Google, edge functions og cron til jobs
- Claude API til analyse, klassificering, beslutningskort, byggebriefs og "Ask Bacon" (MCP-værktøjet)
- Hosting på Vercel (EU)

## Byggerækkefølge (fase 1)

1. Projektopsætning, auth, organisation, designsystem i kode, forside med testdata
2. Opdag: e-conomic og Microsoft Entra, genkendelse af AI-leverandører, scanresultat
3. Lyt: interview-link (mobil web uden login), dansk stemmeagent, transskription og anonymisering
4. Analyse til use cases, ugens tre beslutninger, byggebrief, Ask Bacon via MCP

## Hårde regler

- **Ingen følelsesgenkendelse.** Stemmeagenten analyserer kun indholdet af det, der siges, aldrig tonefald, stemmeleje eller følelser. Det er forbudt på arbejdspladsen efter AI Act art. 5.
- **Stemmeagenten siger altid, at den er en AI**, før samtalen starter.
- **Kun teamniveau.** Ingen målinger, scorer eller lister pr. medarbejder. Interviewfund gemmes uden person-id.
- **Persondata bliver i EU.** Ingen rå lyd gemmes efter transskription, medmindre organisationen aktivt vælger det.
- **Mindst mulige scopes.** Læse-integrationer er read-only. Skrivning sker kun til én modtager, kunden selv har valgt, kun efter en menneskelig godkendelse i Bacon, og kun som nye forslag eller opgaver, aldrig sletning.
- **Intet sættes i drift uden ejer.** Byg-modulet skriver kun briefs i fase 1.

## Design

- Designsystemet er **design v2** (`design-system/v2/`): sort og hvid, stille, med farve kun som signal. `tokens.json` er kilden; `tokens.css` definerer hvert token som CSS-variabel to gange: `:root, .theme-light` og `.theme-dark`. Tailwind-farverne peger på variablerne, så et temaomslag skifter alt.
- **Admin-appen er mørk** (`theme-dark` i `app/(app)/layout.tsx`): 68 px ikon-rail (`sidebar.tsx`), topbjælke med brødkrummer (`top-bar.tsx`), mørk menu på telefon. Der er ingen chat eller agent i appen: kunderne spørger Bacon gennem MCP fra Claude og ChatGPT (`lib/mcp/`). **Medarbejder-, login-, invitations-, onboarding- og delingssider er lyse.** Marketing er lys og skifter mellem hvide og sorte sektioner.
- Brug tokens, aldrig hårdkodede farver: `surface-000…300`, `ink-strong/ink/ink-muted/ink-subtle`, `line`, `line-control` (kanter på felter og knapper, mindst 3:1), `primary`/`primary-ink`, `fill-hover`/`fill-active`. Gamle Stille-navne (`paper`, `muted`, `divider` …) er aliaser; skriv nye klasser med v2-navnene.
- **Rings, ikke skygger:** kort er `surface-100` + `shadow-ring-1`, 20 px hjørner (`Card`). Skygge (`shadow-overlay`) kun på svævende ting: menuer og panel.
- Knapper er piller (`Button`): primær `bg-primary`, sekundær med `line-control`-kant, ghost. 44 px på telefon, 40 px på computer. Én primær handling pr. kort. Filtre og valg er `Chip`; aktiv = primær.
- **Farve er et signal:** `accent-mail` blå = information, `accent-chat` lilla = en person skal beslutte, `accent-docs` grøn = det går godt, `accent-cat` amber = Bacon arbejder eller blød advarsel. Kun som prikker, ikoner og 40–48 px `IconTile` på `tint-*`. Moduler og mål vises med `ModuleTile`/`GlyphTile` (`components/module-tile.tsx`), streg-ikoner i `currentColor`.
- Status vises med `Badge`: neutral, warn (`signal-warn`) eller danger (`signal-danger`). Aldrig accentfarve som status.
- Overskrifter: Inter 300 med stram spatiering (`text-page-title`); UI-tekst 13–15 px. En sektionsoverskrift kan deles i påstand (`ink-strong`) og pointe (`ink-subtle`).
- **Logo:** ordmærket "Bacon" med trynen som "o" (`Wordmark` i `brand.tsx`). Trynen alene (`SnoutMark`) er favicon, rail-mærket (`LogoMark`, sort tryne på lys flise) og Bacons avatar (`SnoutAvatar`, også i `AgentNote`). `bacon-working` er den langsomme puls på noget, Bacon arbejder på.
- **Bacon taler i flowet** med `AgentNote` (tryne-avatar, tekst, knapper): næste skridt, tomme og færdige tilstande. Aldrig en chatboble parkeret i et hjørne.
- **Maskotten** (den blæktegnede gris med solbriller, `Mascot` i `brand.tsx`) bruges kun på lyse flader, højst én gang pr. skærm og aldrig i den mørke app: skateboard på login og velkomst, hængekøje når noget er færdigt, kaffe på 404 og tomme sider, laptop mens man venter. Solbrillerne er den eneste farve. Den er pynt (`alt=""`); teksten ved siden af siger det samme.
- Tabeller: 36 px rækker på computer, 44 px på telefon. Al bevægelse slås fra ved `prefers-reduced-motion`.
- Organisationens sprogindstilling (`organizations.locale`) bestemmer alt, medarbejdere læser: mail, link, forslag og interview. Hardkod aldrig et sprog i den tekst; brug `lib/interview/copy.ts`.
- Admin-appens UI findes på dansk og engelsk og følger personens eget sprogvalg (`members.ui_locale`), ellers organisationens. Hardkod aldrig UI-tekst: brug `lib/i18n` (`getT()`/`useT()`, ét fil pr. område i `lib/i18n/messages/`, dansk og engelsk side om side) og `getFormat()`/`useFormat()` til tal, kroner og datoer. Briefs og andre AI-tekster skrives på organisationens sprog.
- Testdata, kodekommentarer og prompts til Claude er på engelsk, kort og konkret. Bacon taler som en venlig kollega, ikke som en jurist, på begge sprog.
- WCAG 2.1 AA, og alt skal virke i telefonbredde.

## Tone i copy

- Marketing og positionering er på engelsk først: se `docs/messaging.md` for one-liner, tagline og beskrivelser.

- Resultat før proces: "Calls turn into notes", ikke "Use case regarding transcription".
- Tal med kilde: "9 of 11 mentioned it in their interview".
- Verber på knapper: "Start pilot", "See proposal", "Insert text".
