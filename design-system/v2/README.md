# Bacon design system · v2

The visual language for Bacon, the self-driving AI office. Black and white, quiet, keyboard-first, with the AI woven into every surface and an ink-drawn pig in sunglasses for personality.

v2 (20 Nov 2026) keeps the v1 tokens and components and adds: the snout wordmark, the pig mascot and its scenes, light-first marketing pages, and the snout as the agent avatar.

## Files

- `tokens.json` — colours (dark + light), type, spacing, radius, rings. The source of truth.
- `components/bundle.css` — `bn-` component classes. They read CSS variables only: define each token as `--<name>` (e.g. `--surface-000`, `--font-sans`).
- `../assets/` — logo, snout mark, mascot, scenes (SVG).

## Principles

1. **Black and white first.** Marketing pages open **white** and alternate white/black sections. The app is **dark** (`surface-000` #000). Never mid-grey sections.
2. **Colour is a signal, not decoration.** Colour appears only in small dots, icons, icon tiles — and the mascot's sunglasses. Each accent has a meaning (below).
3. **Rings, not shadows.** Cards are `surface-100` + `ring-1`. No drop shadows, no gradients.
4. **Thin and large for headlines, plain for UI.** Inter 300 with tight tracking for display; 13–15px in the app.
5. **The AI is in the flow.** Bacon appears inside the feed, the table, the report — as a note with its snout avatar, sources and an action button. Never a chat bubble parked in a corner.
6. **Honest and a little dry.** Short, plain copy. Says where the product loses. One wink per section at most.

## Logo

- The logo is the word **Bacon** in Inter 600, with the **snout as the "o"** (`assets/logo-wordmark.svg`, or `.bn-wordmark` with the inline snout SVG).
- The snout alone (`assets/snout-mark.svg`) is the favicon, the app-rail mark (black snout on a white 40px tile) and Bacon's avatar in notes and chat.
- Minimal snout variants for other uses: `assets/snout/` (ring, solid, winged, avatar, speed). Ring works down to 20px.

## Mascot

- An ink-drawn pig in sunglasses, scratchy pen lines and fur ticks, shading on the right/lower side. Black ink on white only.
- The **sunglasses are the only colour**: default `accent-cat` (#b5651d on light). They may take any accent (`accent-mail`, `accent-chat`, `accent-docs`) — one per illustration.
- Files: `assets/mascot/` (hero pig on skateboard, plus variants) and `assets/scenes/` (newspaper, surf, toilet, laptop, coffee, hammock, stool with keys).
- Use on white backgrounds; the ink lines vanish on black.
- Suggested uses: hero (skater), "Just do it" autonomy (hammock), monthly report (toilet/newspaper: "Readable in one sitting"), empty states (hammock, coffee), loading (laptop).

## Colour — accent meanings

- `accent-mail` blue — mail, information, links in Bacon's notes
- `accent-chat` purple — chat, memory, decisions that need a person
- `accent-docs` green — docs, routines, things that went well
- `accent-cat` amber — Bacon is working, calls, soft warnings; default sunglasses
- `signal-live` green — live, on, EU, "Just do it"

Accents at dot/icon size only (6–8px dots, 15–18px icons, 40px tiles on `tint-*`).

## Type

Inter 300/400/500/600. Split every section headline: claim in `ink-strong`, punchline in `ink-subtle` ("One report a month. *Readable in one sitting.*"). Eyebrow (13px/500, `ink-subtle`, sentence case) above each section headline.

## Layout

- Marketing: 1200px max width, 24px gutters, 96px section padding, 12px card gaps.
- App: 76px icon rail (labels 11px) → 300px list pane on `surface-050` → work area on `surface-000` with an "Ask Bacon… ⌘K" bar on top. Rows 36px.
- Radii grow with size: chips 6, rows 8, rail items 10, inputs 12, tiles 14, cards 20, buttons pill.

## Motion

- `bn-working`: slow pulse (1.6s) on anything Bacon is working on.
- Hero dot grid (22px pitch) whose dots move away from the cursor.
- Hero pig rolls gently back and forth.
- All motion off under `prefers-reduced-motion`.

## Voice

Verbs first on buttons ("Start pilot", "Send to IT", "Review & send"). Bacon speaks in first person and cites sources ("Built from e-conomic, Entra sign-ins and 38 interviews."). Measure per team, never per person.
