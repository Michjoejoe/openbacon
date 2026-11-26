# Plan · Data pr. formål, og hvordan formål tre og fire kommer ind

**Status:** plan. Bygger videre på `docs/plan-interview-formaal.md` (trin 1, bygget).

## Kort svar
Det er **ét datasæt**, ikke to. Begge formål skriver i de samme tabeller og deler en fælles kerne. Det, der adskiller dem, er nogle få ekstra felter pr. kort og hvad der bliver til use cases. Den kerne skal holdes fast, så alle formål kan sammenlignes over tid. Nye formål tilføjer kun deres egne detaljer.

## Det, vi samler i dag

| | **AI use cases** | **Udfordringer og processer** |
|---|---|---|
| Ét svar (`interviews`) | Afdeling, runde, hvilke punkter der blev dækket | Samme |
| Ét kort (`interview_findings`) | Titel, minutter om ugen, hvorfor det er manuelt, AI-idé med timer sparet, AI i brug | Samme, **plus** slags (opgave/proces/koordinering), andre afdelinger og løsning (AI/automatisering/proces) |
| Værktøjer (`interview_tools`) | AI-værktøjer: hvad, til hvad, hvor mange, værdi | Kun i en opfølgning |
| Indsigter (`interview_insights`) | Blokeringer, idéer, mønstre, citater uden navne | Samme |
| Bliver til use cases | Alle kort | Kun kort med løsningen AI eller automatisering |
| Resultat | Use case-katalog, "Det svarede de", fremgang | Nulpunktet (`/mapping/challenges`), "Det svarede de", fremgang |

Fælles for begge: aldrig person-id, kun afdeling. Intet vises under minimumsgruppen. Den skjulte målsætning og punkterne ligger på runden (`mapping_rounds`).

**Svagheden:** udfordringernes ekstra felter blev lagt som egne kolonner (`kind`, `other_teams`, `fix`). Fortsætter vi sådan, får hvert nyt formål nye kolonner og ændringer i fire databasefunktioner (`mapping_submit`, `mapping_update`, `mapping_mine`, `mapping_public`). Ved fem formål bliver kort-tabellen bred og mest tom.

## Princippet: én kerne, detaljer pr. formål

**Kernen** gælder altid, for alle formål og alle runder. Det er den, nulpunkt, opfølgning og overblik sammenligner på:
- **Hvem:** afdeling, aldrig person.
- **Hvornår:** runde, formål, nulpunkt eller opfølgning.
- **Hvad:** kortets titel med medarbejderens egne ord.
- **Hvor meget:** minutter om ugen.
- **Hvorfor:** årsagen, én sætning.
- **AI nu:** bruges AI til det i dag (ja/nej).
- **Punkter:** hvilke punkter svaret dækkede.
- **Værktøjer og indsigter.**

**Detaljerne** er det, kun ét formål har brug for, fx slags og løsning for udfordringer. Fra formål tre ligger de i én `details`-kolonne (jsonb) på kortet. Formen er beskrevet af formålet selv i `lib/interview/purposes.ts` og tjekkes i koden, og databasen tjekker kun størrelsen. Udfordringernes nuværende kolonner bliver, hvor de er; de virker, og der er ingen grund til at flytte dem nu.

## Et formål er én post i registret
Hvert formål beskriver sig selv ét sted (`purposes.ts`), så et nyt formål ikke kræver en ombygning:

1. **Spørgsmål og standardpunkter**, med dybde og "et godt svar indeholder" (`plan.ts`).
2. **Interviewerens metode:** formålets del af `agent.ts`. Den faste del med de hårde regler er fælles og uændret.
3. **Kortets felter:** kernen plus formålets `details`, og hvilke værktøjer intervieweren har.
4. **Hvad der bliver til use cases** (`becomesUseCase`).
5. **Resultat:** "Det svarede de" og fremgang virker for alle, fordi de bygger på kernen. Et formål kan have en side for sig, som nulpunktet.
6. **Hvad opfølgningen måler:** de fælles fire (tid, AI i brug, værktøjer, punkter) plus eventuelt sine egne.
7. **Testmedarbejdere** til kvalitetsmålingen (`lib/interview/eval/personas.ts`).

Én runde har ét formål. Vil en kunde både finde use cases og udfordringer, kører de to runder. Svarene passer så sammen, og opfølgningen kan sammenligne dem.

## Kandidater til formål tre og fire

| Formål | Til | Kernen dækker | Egne detaljer | Bliver til use cases |
|---|---|---|---|---|
| **AI-brug** (adoption) | Hvor meget og hvordan AI bruges, og hvad der holder igen | Værktøjer, AI nu, blokeringer | Hvor ofte, til hvilke opgaver | Opgaver, hvor AI kunne bruges mere |
| **AI-kompetencer** (parathed) | Hvad afdelingerne har brug for at lære | Indsigter, punkter | Emne og behov ("vil gerne lære at …") | Ingen. Bliver til et uddannelsesbehov pr. afdeling |
| **Frit formål** | Kunden skriver selv målet og punkterne | Hele kernen | Ingen | Som AI use cases |

**AI-kompetencer kræver forsigtighed:** ingen selvvurdering eller score pr. person, heller ikke uden navn. Kun behov samlet pr. afdeling over minimumsgruppen. Det følger reglen om "kun teamniveau".

## Hvad der skal bygges, når formål tre vælges
1. **Database:** `details jsonb` på `interview_findings` med en størrelsescheck, og de fire funktioner sender den igennem. Én migration, testet med PGlite som de andre.
2. **Registret:** typen for et formål samler punkt 1–7 ovenfor. AI og udfordringer flyttes ind uden at ændre adfærd.
3. **Intervieweren:** kortværktøjernes felter laves ud fra formålets `details`. Formålets metodetekst skrives og måles med testmedarbejdere, før den går ud.
4. **Skærmene:** konfiguratoren viser formålet som et valgkort (gør den allerede). Kort og resultater viser `details` generelt.
5. **Måling:** `npm run eval:interview` får formålets testmedarbejdere, og alle hårde regler skal holde, før det går ud.

## Åbne spørgsmål
1. Hvilket formål er nummer tre? Forslag: **AI-brug**, fordi kernen dækker det meste, og det passer til forløbenes ugentlige puls.
2. Skal "Frit formål" findes, eller skal kunden altid vælge et af Bacons formål? Fri tekst giver mest frihed, men mindst sammenlignelige data.
