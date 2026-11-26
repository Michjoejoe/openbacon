# Bacon

**The self-driving AI office. Open source.**

*Bring home the bacon from AI.* Bacon finds, governs and proves the value of AI. You just approve.

Bacon er AI-leadens system til at finde, styre og bevise værdien af AI i virksomheder med 50–500 ansatte. Det udfylder sig selv: stemmeinterviews med medarbejderne, AI-forbrug fundet i regnskab og log-in, AI-register til EU's AI Act og en månedsrapport til direktionen.

*Status: idé under validering, november 2026. Domæne: heybacon.ai.*

## Indhold

```
bacon/
├── CLAUDE.md                     Instruktioner til Claude Code
├── docs/
│   ├── prd.md                    Krav til MVP (fase 1), datamodel og milepæle
│   ├── ai-act.md                 Hvad der er lovpligtigt, og hvilke tools Bacon skal have
│   └── messaging.md              One-liner, tagline og beskrivelser (engelsk)
└── design-system/
    └── v2/                       Design v2
        ├── README.md             Principper, logo, maskot og farvernes betydning
        ├── tokens.json / .css    Farver (mørk og lys), skrift, hjørner, rings
        ├── tailwind.preset.js    Tokens til Tailwind
        ├── components/           bn-klasser til reference
        └── assets/               Ordmærke, tryne, maskot og scener (SVG)
```

## Kom i gang med Claude Code

```bash
cd "~/AI Projects/bacon"
claude
```

Start fx med: *"Læs CLAUDE.md og docs/prd.md, og sæt Next.js + Supabase op med designsystemet. Byg forsiden med testdata, så den ligner design-v2/app-screens/App-1-Home.html."*

## Licens

Bacon er open source under [GNU AGPL-3.0](LICENSE). Du må bruge, ændre og selv hoste det. Tilbyder du en ændret version som tjeneste til andre, skal du dele dine ændringer under samme licens.

Navnet, logoet og grisen er ikke en del af licensen: se [TRADEMARK.md](TRADEMARK.md). Vil du bidrage, så læs [CONTRIBUTING.md](CONTRIBUTING.md). Første pull request beder dig underskrive vores [CLA](CLA.md) én gang.
