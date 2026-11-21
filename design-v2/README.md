# Bacon · design v2 handoff (20 Nov 2026)

Exported from the Claude Design canvas "Bacon – forside". Everything here is static and self-contained, ready for Claude Code to move into `web/` (Next.js) and `landing/`.

```
design-v2/
├── design-system/
│   ├── README.md            principles, logo, mascot, colour meanings — read first
│   ├── tokens.json          colours (dark + light), type, spacing, radius, rings
│   └── components/bundle.css   bn- component classes (read CSS variables only)
├── landing/index.html       the new landing page (open in a browser)
├── app-screens/             5 app screens: Home, Discover, Listen, Register, Report
└── assets/
    ├── logo-wordmark.svg    "Bacon" with the snout as the o
    ├── snout-mark.svg       snout alone: favicon, rail mark, agent avatar
    ├── snout/               5 minimal snout variants
    ├── mascot/              ink pig: hero (amber shades) + 5 variants
    └── scenes/              newspaper, surf, toilet, laptop, coffee, hammock
```

## Notes for Claude Code

- The HTML uses inline styles with literal token values. When porting, map them to the tokens in `design-system/tokens.json` (Tailwind theme or CSS variables) rather than copying hex values.
- Landing page: opens white, sections alternate white/black. The hero has a canvas dot grid that reacts to the mouse (plain JS at the bottom of `index.html`); the mascot's sunglasses use `accent-cat` (#b5651d) and can switch to any accent.
- App screens are dark. The rail links between the five screens. All figures, names and tools in them are made-up example data.
- The mascot SVGs are large (hand-drawn ink texture). Optimise with SVGO, or rasterise to WebP for the web.
- The existing `landing/` folder and its build were left untouched.
