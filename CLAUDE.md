# CLAUDE.md · Bacon

Bacon er et system til AI-transformation for virksomheder med 50–500 ansatte i Norden. Det interviewer medarbejdere med en stemmeagent, finder AI-forbrug i regnskab og log-in, udfylder AI-registret og måler værdien. Mennesker godkender, retter eller siger nej.

## Læs først

1. `docs/prd.md` – hvad der skal bygges i fase 1, datamodel og milepæle
2. `design-system/v2/README.md` – principper, logo, maskot og farvernes betydning
3. `design-v2/app-screens/App-1-Home.html` – facit for den mørke app (App-2 til App-5 for de andre skærme)
4. `docs/ai-act.md` – regler, som både kunderne og Bacon selv skal overholde
5. `docs/plan-interview-formaal.md` – kortlægningens formål (AI use cases eller udfordringer) og nulpunktet

## Stack

- Appen ligger i `web/`. Kør `npm run dev` der. Maskot og scener kopieres fra `design-system/v2/assets/` ved start (`npm run sync:assets`).

- Next.js (App Router) + TypeScript + Tailwind
- Tailwind bruger `design-system/v2/tailwind.preset.js`; globale styles importerer `design-system/v2/tokens.css`
- Supabase i EU-region: Postgres med row-level security pr. organisation, Auth med Microsoft Entra og Google, edge functions og cron til jobs
- Claude API til analyse, klassificering, beslutningskort, byggebriefs og "Ask Bacon" (MCP-værktøjet)
- Hosting på Vercel (EU). Appen deployer automatisk fra `main` i det private repo `Michjoejoe/heybacon`; vi arbejder på `design-v2` og fast-forwarder `main`, når noget skal ud. Kør aldrig `next build` under udvikling (det ødelægger dev-serveren); brug `tsc`, `lint` og `vitest`.
- Landingssiden ligger i `landing/` som statisk HTML. Den danske side (`landing/da/`) genereres med `python3 landing/make-da.py`, og alle engelske tekster skal findes, ellers stopper scriptet. Deploy: `sh landing/build.sh && cd landing/dist && npx vercel deploy --prod`.
- Domæne: `heybacon.ai` (landing) og `app.heybacon.ai` (app), når domænet er koblet på. Indtil da er det `bacon-landing.vercel.app` og `bacon-app-one.vercel.app`. Mail: `hello@heybacon.ai`.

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
- **Ingen resultater under minimumsgruppen** (`MIN_GROUP_SIZE`, eller `organizations.min_group_size` hvis højere). Intet vises før så mange svar i alt, og en afdelings navn først, når den selv har så mange; mindre afdelinger samles som "Andre afdelinger".
- **Én undtagelse: ambassadør-indsats.** I en indsats (`programmes`, "Programme" på engelsk) med `respondent_mode = 'ambassador'` svarer én AI-ambassadør på hele virksomhedens vegne, og svarene vises på virksomhedsniveau uden minimumsgruppe. Det gælder kun der. Agenten spørger stadig aldrig til kolleger, og der gemmes intet person-id på svarene. I `employees`-tilstand gælder minimumsgruppen som altid (`lib/programmes/progress.ts`).
- **Indsatsens indstillinger er data, ikke instruktioner.** Interviewer-profiler defineres i kode (`lib/interview/profiles.ts`), og en indsats vælger en profil og låser dens version. Kontekst og spørgsmål tilføjes efter den faste del i `agent.ts` og kan aldrig erstatte den.
- **Teams og roller, aldrig navne.** Også når et interview handler om koordinering: `other_teams` er kun afdelingsnavne fra organisationen.

## Design

- Designsystemet er **design v2** (`design-system/v2/`): sort og hvid, stille, med farve kun som signal. `tokens.json` er kilden; `tokens.css` definerer hvert token som CSS-variabel to gange: `:root, .theme-light` og `.theme-dark`. Tailwind-farverne peger på variablerne, så et temaomslag skifter alt.
- **Admin-appen er mørk** (`theme-dark` i `app/(app)/layout.tsx`): 68 px ikon-rail (`sidebar.tsx`), topbjælke med brødkrummer (`top-bar.tsx`), mørk menu på telefon. Der er ingen chat eller agent i appen: kunderne spørger Bacon gennem MCP fra Claude og ChatGPT (`lib/mcp/`). **Medarbejder-, login-, invitations-, onboarding- og delingssider er lyse.** Marketing er lys og skifter mellem hvide og sorte sektioner.
- Brug tokens, aldrig hårdkodede farver: `surface-000…300`, `ink-strong/ink/ink-muted/ink-subtle`, `line`, `line-control` (kanter på felter og knapper, mindst 3:1), `primary`/`primary-ink`, `fill-hover`/`fill-active`. Gamle Stille-navne (`paper`, `muted`, `divider` …) er aliaser; skriv nye klasser med v2-navnene.
- **Rings, ikke skygger:** kort er `surface-100` + `shadow-ring-1`, 20 px hjørner (`Card`). Skygge (`shadow-overlay`) kun på svævende ting: menuer og panel.
- **Mørke flader:** siden er off-black (`surface-000` #111113, ikke ren sort), railen er mørkest (`surface-050`), kort er lysere (`surface-100`). Kontrasten for al tekst er regnet efter på hver flade; ændr ikke en flade uden at regne den igen.
- **Liquid glass, kun i den mørke app:** `.ambient` giver en svag glød i signalfarverne bag arbejdsfladen; `.glass` (kort, noter, nøgletal, tabeller), `.glass-bar` (topbjælker) og `.glass-panel` (sidepanel) er frostet glas med lys topkant (`app/globals.css`). Faste flader ved `prefers-reduced-transparency` og uden blur. Railen er fast og mørk.
- **Lyse sider på computer** står i et hvidt kort på et fint prikgitter (`dots-md`); login og onboarding har en brandside til venstre (`auth-dots`). På telefon er de hvide i fuld bredde.
- Knapper er piller (`Button`): primær `bg-primary`, sekundær med `line-control`-kant, ghost. 44 px på telefon, 40 px på computer. Én primær handling pr. kort. Filtre og valg er `Chip`; aktiv = primær.
- **Farve er et signal:** `accent-mail` blå = information, `accent-chat` lilla = en person skal beslutte, `accent-docs` grøn = det går godt, `accent-cat` amber = Bacon arbejder eller blød advarsel. Kun som prikker, ikoner og 40–48 px `IconTile` på `tint-*`. Moduler og mål vises med `ModuleTile`/`GlyphTile` (`components/module-tile.tsx`), streg-ikoner i `currentColor`.
- Status vises med `Badge`: neutral, warn (`signal-warn`) eller danger (`signal-danger`). Aldrig accentfarve som hele mærket: farven sidder som en prik i et neutralt mærke (`StatusPill`: ny blå, pilot amber, rullet ud grøn; registrets markeringer: rød eller amber prik; udfordringer: opgave blå, proces amber, koordinering lilla).
- **Grafer i signalfarver** (`--viz-value` grøn, `--viz-spend` amber, `--viz-info` blå, `--viz-decide` lilla, `--viz-context` grå til sammenligning). Nøgletal er kort med en lille trendlinje (`KpiTile` med `trend` og `color`) og ændringen mod forrige periode.
- Overskrifter: Inter 300 med stram spatiering (`text-page-title`); UI-tekst 13–15 px. En sektionsoverskrift kan deles i påstand (`ink-strong`) og pointe (`ink-subtle`).
- **Logo:** ordmærket "Bacon" med trynen som "o" (`Wordmark` i `brand.tsx`). Trynen alene (`SnoutMark`) er favicon, rail-mærket (`LogoMark`, hvid tryne på en off-grå glasflise, `logo-tile`) og Bacons avatar (`SnoutAvatar`, også i `AgentNote`). `bacon-working` er den langsomme puls på noget, Bacon arbejder på.
- **Bacon taler i flowet** med `AgentNote` (tryne-avatar, tekst, knapper): næste skridt, tomme og færdige tilstande. Aldrig en chatboble parkeret i et hjørne.
- **Maskotten** (den blæktegnede gris med solbriller, `Mascot` i `brand.tsx`) bruges kun på lyse flader, højst én gang pr. skærm og aldrig i den mørke app: skateboard på login og velkomst, hængekøje når noget er færdigt, kaffe på 404 og tomme sider, laptop mens man venter. Solbrillerne er den eneste farve. Den er pynt (`alt=""`); teksten ved siden af siger det samme.
- Tabeller: 36 px rækker på computer, 44 px på telefon. Al bevægelse slås fra ved `prefers-reduced-motion`.
- Organisationens sprogindstilling (`organizations.locale`) bestemmer alt, medarbejdere læser: mail, link, forslag og interview. Hardkod aldrig et sprog i den tekst; brug `lib/interview/copy.ts`.
- Admin-appens UI findes på dansk og engelsk og følger personens eget sprogvalg (`members.ui_locale`), ellers organisationens. Hardkod aldrig UI-tekst: brug `lib/i18n` (`getT()`/`useT()`, ét fil pr. område i `lib/i18n/messages/`, dansk og engelsk side om side) og `getFormat()`/`useFormat()` til tal, kroner og datoer. Briefs og andre AI-tekster skrives på organisationens sprog.
- Testdata, kodekommentarer og prompts til Claude er på engelsk, kort og konkret. Bacon taler som en venlig kollega, ikke som en jurist, på begge sprog.
- WCAG 2.1 AA, og alt skal virke i telefonbredde.

## Kortlægning og nulpunkt

- En kortlægning har et **formål** (`lib/interview/purposes.ts`): `ai_use_cases` (standard) eller `challenges` (udfordringer i opgaver, processer, intern kommunikation og koordinering). Formålet styrer spørgsmål, Bacons opfølgning, kortenes felter og hvad der bliver til use cases. Et nyt emne er et nyt formål her, ikke en ombygning.
- Bacons instruktioner (`lib/interview/agent.ts`) har en **fast del** med de hårde regler (AI-oplysning, privatliv, tempo), som alle formål bruger, og en del pr. formål. AI-formålets tekst er uændret; ændr den ikke uden grund.
- I en udfordringsrunde bliver kun udfordringer med løsningen AI eller automatisering til use cases (`becomesUseCase`). Resten vises i **nulpunktet** (`/mapping/challenges`, beregnet i `lib/mapping/baseline.ts`): nøgletal, de tre slags, overleveringer mellem afdelinger og en tabel pr. afdeling.

## Open source

- Bacon er open source under AGPL-3.0 (`LICENSE`). Det offentlige repo er `Michjoejoe/openbacon`; det private repo med hele historikken er `Michjoejoe/heybacon`.
- Det offentlige repo opdateres med et øjebliksbillede: `sh scripts/public-snapshot.sh ../bacon-public`, derefter commit og push i `../bacon-public`. Scriptet udelader interne dokumenter (kunder, partnere, pitch, forretningsmodel) og stopper, hvis noget privat er sluppet med.
- Skriv aldrig nøgler, kundenavne eller interne tal i filer, der kan blive offentlige. Et nyt internt dokument skal på listen `PRIVATE` i `scripts/public-snapshot.sh`.

## Tone i copy

- Marketing og positionering er på engelsk først: se `docs/messaging.md` for one-liner, tagline og beskrivelser.

- Resultat før proces: "Calls turn into notes", ikke "Use case regarding transcription".
- Tal med kilde: "9 of 11 mentioned it in their interview".
- Verber på knapper: "Start pilot", "See proposal", "Insert text".
