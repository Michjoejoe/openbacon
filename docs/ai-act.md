# AI Act: hvad der er lovpligtigt, og hvad Bacon skal kunne

*Status pr. november 2026. Produktanalyse, ikke juridisk rådgivning.*

## Kort

En virksomhed med 50–500 ansatte, der bruger andres AI ("idriftsætter"), har i dag tre reelle pligter:
1. Undgå forbudt praksis (art. 5).
2. Tage tiltag for medarbejdernes AI-kundskab (art. 4).
3. Være gennemsigtig om chatbots, deepfakes og AI-tekst (art. 50).

Højrisikopligterne (art. 26) gælder først fra 2. december 2027 og kun ved brug til fx rekruttering, medarbejdervurdering eller kreditvurdering. Et AI-register er ikke lovpligtigt, men det er den eneste praktiske måde at vide, om man er omfattet.

## Tidslinje (efter Digital Omnibus, forordning (EU) 2026/1744, i kraft 27. juli 2026)

| Dato | Regel |
|---|---|
| 2. feb 2025 | Forbudt praksis (art. 5) og AI-kundskab (art. 4). Art. 4 er siden blødt op til en indsatspligt |
| 2. aug 2025 | Regler for udbydere af generelle AI-modeller og bødebestemmelser |
| 2. aug 2026 | Gennemsigtighed (art. 50) og håndhævelse ved nationale myndigheder |
| 2. dec 2026 | Nye forbud mod AI, der laver ikke-samtykkebaserede intime billeder og misbrugsmateriale. Overgang for maskinlæsbar mærkning slutter |
| 2. dec 2027 | Højrisiko efter bilag III, herunder brugerpligterne i art. 26 |
| 2. aug 2028 | Højrisiko i regulerede produkter (bilag I) |

I Danmark er Digitaliseringsstyrelsen centralt kontaktpunkt. Tilsynet med højrisiko var endnu ikke fastlagt i oktober 2026.

## Pligter for brugeren

| Pligt | I praksis | Konsekvens |
|---|---|---|
| Forbudt praksis (art. 5) | Ingen følelsesgenkendelse af medarbejdere, ingen social scoring, ingen manipulation | Op til €35 mio. / 7 % |
| AI-kundskab (art. 4) | Løbende tiltag tilpasset systemer og roller. Intet bestemt niveau pr. person | Nationalt tilsyn; dokumentation af tiltag er beviset |
| Gennemsigtighed (art. 50) | Mærkning af deepfakes; oplysning når AI-tekst udgives til offentligheden uden menneskelig redaktion; oplysning ved følelsesgenkendelse/biometri | Op til €15 mio. / 3 % |
| Egen chatbot (art. 50, stk. 1) | Bygger man selv en chatbot, er man udbyder og skal oplyse, at det er AI | Op til €15 mio. / 3 % |
| Højrisiko (art. 26) | Brug efter anvisning, menneskeligt tilsyn, overvågning, logs i mindst 6 måneder, informér medarbejderrepræsentanter | Fra dec. 2027 |

## Ikke lovpligtigt (men god praksis)

Internt AI-register, AI-officer, AI-politik, kursusbeviser, underskrift af Code of Practice (frivillig, men godkendt som tilstrækkelig til art. 50), konsekvensanalyse (art. 27 kun for offentlige og finans), DPIA (følger af GDPR), opdagelse af shadow AI.

## Tools i Bacon

| Tool | Krav | Fase |
|---|---|---|
| Klassificering i registret (forbudt / højrisiko / art. 50 / minimal), med begrundelse | Alle | 1 |
| Tjek for forbudt praksis, fx følelsesanalyse af stemme eller ansigt | Art. 5 | 1 |
| Art. 50-tjek og tekster med EU-ikoner fra Code of Practice | Art. 50 | 1–2 |
| AI-kundskabslog: rollebaserede tiltag, kvittering for retningslinjer, modenhedsmåling | Art. 4 | 2 |
| HR-alarm for rekruttering, vurdering, opgavefordeling og overvågning | Art. 26 | 1–2 |
| Udbyder-advarsel i Byg: egen chatbot eller ændret system | Art. 25 og 50(1) | 2 |
| Højrisikopakke: tilsynsansvarlig, logopbevaring, leverandørdokumentation, skabelon til medarbejderrepræsentanter | Art. 26 | 3 (før dec. 2027) |
| Regelovervågning: datoer og vejledninger | Alle | 2 |

## Hvad Bacon ikke skal bygge

Overensstemmelsesvurdering og CE-mærkning, vandmærkningsteknologi, konsekvensanalyse for grundlæggende rettigheder (indtil evt. offentlige kunder), juridisk rådgivning.

## Hvad Bacon selv skal overholde

1. **Stemmeagenten må aldrig aflæse følelser.** Følelsesgenkendelse på arbejdspladsen er forbudt. Kun indholdet af det, der siges, må analyseres.
2. **Stemmeagenten skal oplyse, at den er AI** (art. 50, stk. 1).
3. **Kun teamniveau.** Måling af enkeltpersoners brug eller præstation kan gøre Bacon til et højrisikosystem for medarbejderovervågning fra december 2027.
   I et ambassadør-forløb svarer én person for hele virksomheden. Det, der måles, er virksomhedens AI-rutine (bruges den, og hvor meget tid sparer den), ikke personens brug eller præstation. Spørgsmålene og visningerne skal blive ved med at handle om rutinen, så forløbet ikke glider over i at vurdere ambassadøren.

Få en advokat til at gennemgå klassificeringslogikken, før den sælges som compliance.

## Kilder

- White & Case: EU AI Omnibus enters into force — https://www.whitecase.com/insight-alert/eu-ai-omnibus-enters-force-amending-ai-act
- Cooley: Digital AI Omnibus delays key deadlines — https://cdp.cooley.com/digital-ai-omnibus-delays-key-deadlines-introduces-new-rules/
- Gibson Dunn: Omnibus agreement — https://www.gibsondunn.com/eu-ai-act-omnibus-agreement-postponed-high-risk-deadlines-and-other-key-changes/
- Paul Weiss: nye forbud — https://www.paulweiss.com/insights/client-memos/next-stop-on-the-digital-omnibus-ai-act-reforms-and-new-commission-guidance
- Knowledge Foundry: art. 4 — https://www.knowledge-foundry.com/regulations/eu-ai-act-ai-literacy
- DLA Piper: brugerpligter — https://knowledge.dlapiper.com/dlapiperknowledge/globalemploymentlatestdevelopments/2026/deployer-obligations-under-the-ai-act-implications-for-employers-from-2-august-2026
- Europa-Kommissionen: Code of Practice — https://digital-strategy.ec.europa.eu/en/policies/code-practice-ai-generated-content
- Opsio: tilsyn i Danmark — https://opsiocloud.com/da/knowledge-base/ai-forordningen-danmark-tilsyn/
