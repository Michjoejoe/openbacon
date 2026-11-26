import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { SnoutMark } from "./brand";

/* Buttons ------------------------------------------------------------------------------ */

type Variant = "primary" | "secondary" | "ghost";
type Size = "md" | "lg";

// Design v2: pill buttons. One primary per view (white on the dark app, black on light pages),
// a secondary on a raised field with an outline, and a quiet ghost for "Back" or "Later".
const variants: Record<Variant, string> = {
  primary: "rounded-pill bg-primary text-primary-ink hover:bg-primary-hover",
  secondary: "rounded-pill border border-line-control bg-surface-200 text-ink-strong hover:bg-surface-300",
  ghost: "rounded-pill text-ink hover:bg-fill-hover",
};

// md: 44 px on phones, 40 px on desktop. lg: the big call to action on employee screens.
const sizes: Record<Size, string> = {
  md: "min-h-control px-4 text-small lg:min-h-10",
  lg: "min-h-[52px] px-6 text-body",
};

const base = "inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap cursor-pointer no-underline disabled:cursor-default disabled:opacity-50";

/** The button look for anything that has to stay a plain element, like an OAuth <a>. */
export const buttonClass = (variant: Variant = "primary", size: Size = "md", className = "") => `${base} ${sizes[size]} ${variants[variant]} ${className}`;

export function Button({ variant, size, className, ...props }: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button type="button" className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

/* Choices ------------------------------------------------------------------------------ */

/** A pill to pick from a few options. Active takes the primary colour. */
export function Chip({ on, className = "", ...props }: ComponentProps<"button"> & { on: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={`inline-flex min-h-control cursor-pointer items-center gap-2 rounded-pill border px-4 text-body font-medium transition-colors ${
        on ? "border-primary bg-primary text-primary-ink" : "border-line-control bg-surface-200 text-ink hover:border-ink-strong"
      } ${className}`}
      {...props}
    />
  );
}

/** A larger choice with a title and a line of text. The chosen one gets a strong outline. */
export function ChoiceCard({ on, className = "", ...props }: ComponentProps<"button"> & { on: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={`flex min-h-[64px] w-full cursor-pointer items-center gap-3 rounded-xl border bg-surface-100 px-4 py-3 text-left transition-colors ${
        on ? "border-ink-strong" : "border-line hover:border-line-control"
      } ${className}`}
      {...props}
    />
  );
}

/* Fields -------------------------------------------------------------------------------- */

// 16 px text, so iOS doesn't zoom in on focus.
const field = "w-full rounded-lg border border-line-control bg-surface-200 text-body text-ink-strong outline-none placeholder:text-ink-subtle focus:border-ink-strong disabled:cursor-default disabled:bg-surface-100 disabled:text-ink-muted";

export const Input = ({ className = "", ...props }: ComponentProps<"input">) => <input className={`${field} h-11 px-3.5 ${className}`} {...props} />;

export const Select = ({ className = "", ...props }: ComponentProps<"select">) => <select className={`${field} h-11 cursor-pointer px-3.5 ${className}`} {...props} />;

export const Textarea = ({ className = "", ...props }: ComponentProps<"textarea">) => <textarea className={`${field} px-3.5 py-2.5 leading-snug ${className}`} {...props} />;

// Shows a field can be changed. Sits inside the field, on the right; give the field room for it.
export function EditIcon({ className = "" }: { className?: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`pointer-events-none absolute right-3 top-[13px] text-ink-muted ${className}`}>
      <path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3Z" />
      <path d="M14 8l3 3" />
    </svg>
  );
}

// The arrow on everything that opens. Matches the arrow on dropdowns in globals.css.
export function ChevronDown({ open = false, className = "" }: { open?: boolean; className?: string }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`flex-none transition-transform ${open ? "rotate-180" : ""} ${className}`}
    >
      <path d="M6 9.5l6 6 6-6" />
    </svg>
  );
}

/* Badges ------------------------------------------------------------------------------ */

// Status only, never decoration: neutral, warning or error.
export type BadgeTone = "neutral" | "warn" | "danger";
const badgeTones: Record<BadgeTone, string> = {
  neutral: "bg-fill-active text-ink-soft",
  warn: "bg-signal-warn-bg text-signal-warn",
  danger: "bg-signal-danger-bg text-signal-danger",
};

export function Badge({ tone = "neutral", size = "md", children, className = "" }: { tone?: BadgeTone; size?: "sm" | "md"; children: ReactNode; className?: string }) {
  const sized = size === "sm" ? "h-6 px-2 text-caption" : "px-2.5 py-1 text-meta";
  return <span className={`inline-flex items-center whitespace-nowrap rounded-pill font-medium ${sized} ${badgeTones[tone]} ${className}`}>{children}</span>;
}


/* Layout -------------------------------------------------------------------------------- */

/** A card: surface-100 with a 1 px inset ring. Design v2 has no drop shadows. */
export function Card({ children, className = "", as: As = "section", ...props }: { children: ReactNode; className?: string; as?: "section" | "div" | "article" | "li" } & Record<string, unknown>) {
  return (
    <As className={`glass rounded-2xl bg-surface-100 shadow-ring-1 ${className}`} {...props}>
      {children}
    </As>
  );
}

/** A 40 px icon tile on a tint: the v2 way to give a card its module colour in the app. */
export type Tint = "mail" | "chat" | "docs" | "cat";
const tints: Record<Tint, string> = {
  mail: "bg-tint-mail text-tint-mail-ink",
  chat: "bg-tint-chat text-accent-chat",
  docs: "bg-tint-docs text-accent-docs",
  cat: "bg-tint-cat text-accent-cat",
};

export function IconTile({ tint, children, size = "md", className = "" }: { tint: Tint; children: ReactNode; size?: "md" | "lg"; className?: string }) {
  return (
    <span aria-hidden="true" className={`flex ${size === "lg" ? "h-12 w-12 rounded-xl" : "h-10 w-10 rounded-lg"} flex-none items-center justify-center ${tints[tint]} ${className}`}>
      {children}
    </span>
  );
}

/** Bacon speaking in the flow: the snout as avatar, a short note, and its actions. */
export function AgentNote({ children, actions, className = "" }: { children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={`glass flex gap-3 rounded-xl bg-surface-200 p-4 shadow-ring-1 ${className}`}>
      <span aria-hidden="true" className="flex h-8 w-8 flex-none items-center justify-center rounded-pill bg-ink-strong text-surface-000">
        <SnoutMark size={18} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="text-small text-ink">{children}</div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

/** Page title, one line of meta with source or time, and actions on the right. */
export function PageHeader({ title, meta, eyebrow, actions }: { title: ReactNode; meta?: ReactNode; eyebrow?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 max-w-2xl flex-col gap-1">
        {eyebrow && <span className="text-meta font-medium text-ink-subtle">{eyebrow}</span>}
        <h1 className="text-page-title text-ink-strong">{title}</h1>
        {meta && <p className="text-body text-ink-muted">{meta}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** A list row: title, meta under it, and something on the right such as a number or badge. */
export function ListRow({ title, meta, end, href }: { title: ReactNode; meta?: ReactNode; end?: ReactNode; href?: string }) {
  const body = (
    <>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body font-medium">{title}</span>
        {meta && <span className="truncate text-meta text-ink-muted">{meta}</span>}
      </span>
      {end && <span className="flex flex-none items-center gap-2 text-right tabular-nums">{end}</span>}
    </>
  );
  const cls = "flex items-center gap-4 border-b border-line py-3.5 last:border-b-0";
  return href ? (
    <li>
      <Link href={href} className={`${cls} text-ink no-underline hover:bg-fill-hover`}>
        {body}
      </Link>
    </li>
  ) : (
    <li className={cls}>{body}</li>
  );
}

/* Key figures ---------------------------------------------------------------------------- */

export type Kpi = { value: ReactNode; label: string; note?: ReactNode; href?: string; delta?: ReactNode; attention?: boolean; trend?: number[]; color?: string };

/** A small trend line under a key figure. Decorative: the change is also said in words. */
export function Sparkline({ values, color = "var(--viz-accent)" }: { values: number[]; color?: string }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * 100, 26 - ((v - min) / span) * 22]);
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true" className="mt-auto h-7 w-full pt-1">
      <polygon points={`0,28 ${line} 100,28`} fill={color} opacity="0.12" />
      <polyline points={line} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** One key figure: a line above, a label, the number and one sentence with its source. */
export function KpiTile({ value, label, note, href, delta, attention, trend, color }: Kpi) {
  const body = (
    <>
      <span className="flex items-center gap-2 text-small font-medium text-ink-muted">
        {attention && <span className="h-2 w-2 flex-none rounded-pill bg-signal-danger" aria-hidden="true" />}
        {label}
      </span>
      <span className="whitespace-nowrap text-kpi text-ink-strong">{value}</span>
      {note && <span className="text-meta text-ink-subtle">{note}</span>}
      {delta}
      {trend && <Sparkline values={trend} color={color} />}
    </>
  );
  // A small card per figure, so each number stands on its own surface.
  const cls = "glass flex min-w-0 flex-col items-start gap-1.5 rounded-2xl bg-surface-100 p-5 shadow-ring-1";
  return href ? (
    <Link href={href} className={`${cls} text-ink no-underline transition-shadow hover:shadow-ring-3`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** A row of key figures. */
/** The label is read out by screen readers; pass it in the reader's language. */
export function KpiRow({ items, label }: { items: Kpi[]; label: string }) {
  return (
    <section aria-label={label} className={`grid grid-cols-2 gap-3 ${items.length >= 4 ? "lg:grid-cols-4" : "md:grid-cols-3"}`}>
      {items.map((item) => (
        <KpiTile key={item.label} {...item} />
      ))}
    </section>
  );
}

/** The older name. Colour and icon are ignored: pastel only lives in picture fields now. */
export function PageIntro({ eyebrow, title, children }: { eyebrow?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex max-w-2xl flex-col gap-1">
      {eyebrow && <span className="text-meta font-medium text-ink-muted">{eyebrow}</span>}
      <h1 className="text-page-title">{title}</h1>
      {children && <p className="text-body text-ink-muted">{children}</p>}
    </div>
  );
}
