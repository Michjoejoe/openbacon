# Plan · Formål for en kortlægning (trin 1)

**Status:** bygget på `design-v2`. Databaseændringen (`supabase/migrations/20261122000000_round_purpose.sql`) er skrevet, men ikke kørt endnu.

## Hvorfor

En kunde vil bruge kortlægningen som et **nulpunkt** for udfordringer i opgaveløsning og proceshåndtering, herunder intern kommunikation og koordinering. I dag kan intervieweren kun finde AI use cases: spørgsmålet kan ændres, men Bacons instruktioner, kortene og alt bagefter er bygget til AI.

AI use cases forbliver det primære. I stedet for at ændre intervieweren får en kortlægning et **formål**, som styrer spørgsmål, opfølgning, kort og resultater. Et nyt emne senere er så et nyt formål, ikke en ombygning (samme tanke som Sona8: kunden vælger, hvad runden handler om).

## De to formål i trin 1

| | **AI use cases** (standard) | **Udfordringer og processer** |
|---|---|---|
| Til | Finde opgaver, hvor AI kan give tid tilbage | Nulpunkt: hvad gør opgaveløsningen svær |
| Spørgsmål (dansk standard) | "Hvad tager for lang tid i din uge?" | "Hvad gør din arbejdsdag sværere, end den behøver at være?" |
| Kort | En opgave: tid pr. uge, hvorfor den er manuel, AI-idé | En udfordring af én af tre slags (nedenfor), tid, hvilke teams den går på tværs af, og hvilken slags løsning den kræver |
| Bliver til use cases | Alle kort, som i dag | Kun udfordringer, hvor løsningen er AI eller automatisering. Resten gemmes til nulpunktsrapporten (trin 3) |

**De tre slags udfordringer**
- **Opgave:** noget, der tager for lang tid.
- **Proces:** overleveringer, ventetid, dobbeltarbejde, fejl der skal rettes, uklare trin.
- **Kommunikation og koordinering:** information, der går tabt mellem teams, uklart hvem der beslutter, møder der kunne have været en opdatering, viden der er svær at finde.

**Løsning pr. udfordring:** AI · automatisering · proces eller organisation (ikke AI). Den sidste gør Bacon troværdig: ikke alt er en AI-sag.

## Valget: "Hvad vil I finde ud af?"

Et nyt første skridt i **Kortlægning**, før spørgsmål, frist og afdelinger:

- To store valgkort side om side (ét pr. formål), med ikon, én sætning og hvad man får ud af det. "AI use cases" er valgt på forhånd.
- Valget udfylder standardspørgsmålet, som stadig kan rettes.
- Kortet for "Udfordringer og processer" siger tydeligt: "AI-mulighederne kommer også med."
- Formålet står på runden og kan ikke skiftes, mens den er åben (svarene skal passe sammen).

Onboarding og Startplan bruger fortsat "AI use cases" uden at spørge, så den korte vej ikke bliver længere.

## Hvad der ændres

### 1. Database (én migration, vises før den køres)
- `mapping_rounds.purpose`: `'ai_use_cases' | 'challenges'`, standard `'ai_use_cases'`. Eksisterende runder bliver AI use cases.
- `interview_findings`: `kind` (`'task' | 'process' | 'coordination'`, standard `'task'`), `other_teams text[]` (kun afdelingsnavne fra organisationen, aldrig personer), `fix` (`'ai' | 'automation' | 'process'`, kan være tom).
- `mapping_public` returnerer `purpose`. `mapping_submit` og `mapping_update` gemmer de nye felter og afviser teams, der ikke findes i organisationen.

### 2. Formål som ét register (`lib/interview/purposes.ts`, nyt)
Hvert formål samler ét sted: standardspørgsmål pr. sprog, interviewerens mål og opfølgning, hvilke felter et kort har, hvad der bliver til use cases. Nye formål senere (AI-brug, AI-kompetencer, frit spørgsmål) tilføjes her.

### 3. Intervieweren (`lib/interview/agent.ts`)
- Systemprompten deles i en **fast del** (AI-oplysning, ingen navne, ingen følelsesgenkendelse, kun teamniveau) og en **formålsdel**.
- Formålet "Udfordringer og processer": find to til fire konkrete udfordringer, spørg til sidste gang det skete, hvilke teams der var involveret, og hvad konsekvensen var. Ved koordinering styres mod roller og teams, aldrig navne.
- Værktøjerne `add_task` og `update_task` får `kind`, `other_teams` og `fix`. `suggest_ai` bruges kun, når løsningen er AI.
- Den hurtige vej (`extractTasks`) bliver formålsbevidst på samme måde.

### 4. Medarbejdersiden (`components/interview/*`, `lib/interview/copy.ts`)
- Tekster pr. formål på dansk og engelsk, som resten af medarbejdersiden (svensk, norsk og finsk falder tilbage til engelsk, som i dag): spørgsmål, panelets titel ("Dine use cases" eller "Dine udfordringer"), eksempelkort. AI-oplysningen er den samme.
- Mailen til afdelingslederne og fanens titel følger rundens formål og spørgsmål.
- Kortene viser slags som et lille mærke med en farvet prik (samme mønster som status) og de involverede teams.

### 5. Admin (`components/mapping/start-mapping.tsx` m.fl.)
- Valget "Hvad vil I finde ud af?" som beskrevet ovenfor.
- Kortlægningens status viser antal svar som i dag, plus antal udfordringer pr. slags for en udfordringsrunde.
- Grupperingen (`lib/mapping/grouping.ts`) laver kun use cases af fund med løsning AI eller automatisering i en udfordringsrunde. De øvrige venter på trin 3.

### 6. Demo uden database (`lib/mapping/demo.ts`, `seed.ts`)
Formålet gemmes også i hukommelses-runden, så valget og previewet virker lokalt.

## Hårde regler, der gælder uændret
- Bacon siger, at den er en AI, før samtalen starter.
- Kun teamniveau. `other_teams` er afdelinger, aldrig personer. Ingen person-id.
- Kun indholdet analyseres, aldrig tonefald eller følelser.
- Medarbejderen ser og godkender sine kort, før noget sendes.

## Test
- Enhedstest: formålsregistret, at systemprompten altid har de faste regler for begge formål, at et udfordringskort uden AI-løsning ikke bliver til en use case, at ukendte teams afvises.
- `tsc`, `lint`, `vitest`.
- Browser: start en runde af hver slags i demo, gennemfør previewet for "Udfordringer og processer" på telefon og computer, på dansk og engelsk.

## Ikke med i trin 1
- Det nye design af hele Kortlægning (trin 2).
- Nulpunktsrapporten (trin 3): bygget som `/mapping/challenges` med nøgletal, de tre slags, overleveringer mellem afdelinger og en tabel pr. afdeling. Omskrevne citater mangler stadig.
- Flere formål end de to.

## Åbne spørgsmål
1. Navnene: "AI use cases" og "Udfordringer og processer". Andre ønsker?
2. Svensk, norsk og finsk mangler for hele medarbejdersiden, ikke kun her. Det er en opgave for sig.
