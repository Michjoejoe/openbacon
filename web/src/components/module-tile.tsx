import type { ReactNode } from "react";
import type { Module } from "@/lib/types";
import { IconTile, type Tint } from "./ui";

// Design v2: a module shows as a line icon on a small tint. The colour follows its meaning:
// green for new use cases (things that can go well), amber for spend (soft warning),
// purple for governance (a person must decide), blue for what discovery found.
const tint: Record<Module, Tint> = { ideas: "docs", spend: "cat", govern: "chat", discover: "mail" };

export type Glyph = Module | "listen" | "report" | "adopt" | "ask";

const glyph: Record<Glyph, ReactNode> = {
  listen: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
    </>
  ),
  report: <path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5" />,
  adopt: <path d="M4 19h16M6 15l4-4 3 3 5-6M14 8h4v4" />,
  ask: <path d="M5 6h14v9H9l-4 4zM9 10.5h6" />,
  ideas: <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3zM9.5 9.5c.8-1 1.7-1 2.5 0s1.7 1 2.5 0" />,
  spend: (
    <>
      <ellipse cx="12" cy="6" rx="7" ry="3" />
      <path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" />
    </>
  ),
  govern: <path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6zM9 12l2 2 4-4" />,
  discover: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="M20 20l-4.5-4.5" />
    </>
  ),
};

export function ModuleTile({ module, size = "md", className }: { module: Module; size?: "md" | "lg"; className?: string }) {
  return <GlyphTile glyph={module} tint={tint[module]} size={size} className={className} />;
}

/** Any of Bacon's line icons on a tint, for places that aren't a module (onboarding goals, steps). */
export function GlyphTile({ glyph: g, tint: t, size = "md", className }: { glyph: Glyph; tint: Tint; size?: "md" | "lg"; className?: string }) {
  const px = size === "lg" ? 24 : 18;
  return (
    <IconTile tint={t} size={size} className={className}>
      <svg width={px} height={px} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {glyph[g]}
      </svg>
    </IconTile>
  );
}
