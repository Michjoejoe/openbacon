// The wordmark and the snout. The "o" in Bacon is always a snout.

/** The wordmark: "Bacon" in Inter 600, the snout as the "o", in the current text colour. */
export function Wordmark({ className = "text-2xl" }: { className?: string }) {
  return (
    <span role="img" aria-label="Bacon" className={`inline-flex items-baseline font-semibold leading-none tracking-[-0.03em] ${className}`}>
      Bac
      <svg viewBox="0 0 30 24" aria-hidden="true" className="mx-[0.03em] h-[0.62em] w-[0.78em] self-center">
        <ellipse cx="15" cy="12" rx="12.5" ry="9.5" fill="none" stroke="currentColor" strokeWidth="3.6" />
        <circle cx="11" cy="12" r="2.4" fill="currentColor" />
        <circle cx="19" cy="12" r="2.4" fill="currentColor" />
      </svg>
      n
    </span>
  );
}

/** The snout alone, in the current text colour: rail mark, favicon and Bacon's avatar. */
export function SnoutMark({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={Math.round(size * 0.8)} viewBox="0 0 30 24" className={className} aria-hidden="true">
      <ellipse cx="15" cy="12" rx="12.5" ry="9.5" fill="none" stroke="currentColor" strokeWidth="3.6" />
      <circle cx="11" cy="12" r="2.4" fill="currentColor" />
      <circle cx="19" cy="12" r="2.4" fill="currentColor" />
    </svg>
  );
}

/** The app's mark: the snout in strong ink on an off-grey glass tile, like the cards around it. */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="logo-tile flex flex-none items-center justify-center rounded-lg bg-surface-300 text-ink-strong shadow-ring-2"
      style={{ width: size, height: size }}
    >
      <SnoutMark size={Math.round(size * 0.55)} />
    </span>
  );
}

/** Bacon's avatar: the snout on a round tile in strong ink. `working` pulses slowly. */
export function SnoutAvatar({ size = 56, working = false }: { size?: number; working?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex flex-none items-center justify-center rounded-pill bg-ink-strong text-surface-000 ${working ? "bacon-working" : ""}`}
      style={{ width: size, height: size }}
    >
      <SnoutMark size={Math.round(size * 0.54)} />
    </span>
  );
}

// The ink pig (design v2). Black ink on white only, so it lives on the light pages, and at
// most once per screen. Files are copied from design-system/v2/assets/ by `npm run sync:assets`.
// Height over width for each drawing, so the page doesn't jump while it loads.
const scenes = {
  "mascot/hero-pig-amber-shades": 760 / 480,
  "scenes/scene-4-laptop": 4 / 3,
  "scenes/scene-5-coffee": 4 / 3,
  "scenes/scene-6-hammock": 4 / 3,
};
export type Scene = keyof typeof scenes;

/** Decorative: the text next to it always says the same thing. `width` is in px. */
export function Mascot({ scene, width = 160, className }: { scene: Scene; width?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/${scene}.svg`} alt="" width={width} height={Math.round(width * scenes[scene])} loading="lazy" decoding="async" className={`h-auto ${className ?? ""}`} />
  );
}
