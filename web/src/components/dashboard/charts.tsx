"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useLocale, useT } from "@/lib/i18n/client";
import type { UiLocale } from "@/lib/i18n/locales";

// Small, quiet charts in the Bacon style: one accent series, thin marks with rounded
// data ends, recessive grid, a value label where it helps, a tooltip on hover and focus,
// and a table view so no number is hidden behind a hover.

/* Table toggle ----------------------------------------------------------------- */

export function ChartCard({
  title,
  subtitle,
  action,
  table,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  table: { header: string[]; rows: (string | number)[][] };
  children: ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  const t = useT().overview.dashboard;
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-3 glass rounded-2xl bg-surface-100 p-5 shadow-ring-1">
      <div className="grid grid-cols-[1fr_auto] items-start gap-3 border-b border-line pb-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="text-card-title">{title}</h2>
          {subtitle && <p className="text-meta text-ink-muted">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-pressed={asTable}
            onClick={() => setAsTable((t) => !t)}
            className="min-h-control cursor-pointer rounded-sm px-2 text-meta text-ink-muted underline-offset-2 hover:bg-fill-hover hover:text-ink lg:min-h-7"
          >
            {asTable ? t.showChart : t.showTable}
          </button>
          {action}
        </div>
      </div>
      {asTable ? (
        <table className="w-full border-collapse text-small">
          <thead>
            <tr className="border-y border-line-strong text-left text-meta text-ink-muted">
              {table.header.map((h, i) => (
                <th key={h} scope="col" className={`py-2 font-medium ${i > 0 ? "text-right" : ""}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r, i) => (
              <tr key={i} className="border-b border-line last:border-b-0">
                {r.map((c, j) => (
                  <td key={j} className={`py-2 tabular-nums ${j > 0 ? "text-right" : ""}`}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        children
      )}
    </section>
  );
}

/* Tooltip ----------------------------------------------------------------------- */

// Tooltips near an edge open inwards, so they never run off the card.
function Tip({ show, lines, align = "center" }: { show: boolean; lines: { value: string; label: string }[]; align?: "start" | "center" | "end" }) {
  if (!show) return null;
  const position = align === "start" ? "left-0" : align === "end" ? "right-0" : "left-1/2 -translate-x-1/2";
  return (
    <span
      role="tooltip"
      className={`pointer-events-none absolute bottom-full z-10 mb-2 whitespace-nowrap rounded-md bg-primary px-3 py-2 text-left text-primary-ink shadow-float ${position}`}
    >
      {lines.map((l) => (
        <span key={l.label} className="block text-caption leading-snug">
          <b className="text-meta">{l.value}</b> <span className="text-primary-ink/70">{l.label}</span>
        </span>
      ))}
    </span>
  );
}

/* Columns over time ------------------------------------------------------------------ */

const niceMax = (n: number) => {
  if (n <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(n));
  const s = n / p;
  return (s <= 1 ? 1 : s <= 2 ? 2 : s <= 2.5 ? 2.5 : s <= 5 ? 5 : 10) * p;
};
const compact = (n: number, locale: UiLocale) => new Intl.NumberFormat(locale === "da" ? "da-DK" : "en-GB", { notation: "compact", maximumFractionDigits: 1 }).format(n);

/** `accent` colours the latest column; earlier ones are context. Pass a --viz-* colour by meaning. */
export function ColumnChart({ data, format, accent = "var(--viz-accent)" }: { data: { label: string; value: number; detail: string }[]; format: (n: number) => string; accent?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const locale = useLocale();
  const max = niceMax(Math.max(...data.map((d) => d.value)));
  const ticks = [0, max / 2, max];
  return (
    <div className="flex gap-3">
      {/* Y axis: three clean ticks */}
      <div className="relative h-[160px] w-9 flex-none text-right text-caption tabular-nums text-ink-muted" aria-hidden="true">
        {ticks.map((t) => (
          <span key={t} className="absolute right-0 -translate-y-1/2" style={{ bottom: `${(t / max) * 100}%`, transform: "translateY(50%)" }}>
            {compact(t, locale)}
          </span>
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="relative h-[160px]">
          {ticks.map((t) => (
            <span key={t} className="absolute inset-x-0 h-px bg-[var(--viz-grid)]" style={{ bottom: `${(t / max) * 100}%` }} aria-hidden="true" />
          ))}
          <div className="absolute inset-0 flex items-end justify-around gap-[2px]">
            {data.map((d, i) => {
              const last = i === data.length - 1;
              return (
                <button
                  key={d.label}
                  type="button"
                  aria-label={`${d.label}: ${format(d.value)}`}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  className="relative flex h-full flex-1 cursor-default items-end justify-center"
                >
                  <span
                    className={`block w-full max-w-[26px] rounded-t-[4px] transition-transform ${hover === i ? "-translate-y-0.5" : ""}`}
                    style={{ height: `${(d.value / max) * 100}%`, background: last ? accent : "var(--viz-context)" }}
                  />
                  {last && hover === null && (
                    <span className="absolute -translate-y-1 text-caption font-semibold" style={{ bottom: `${(d.value / max) * 100}%` }}>
                      {compact(d.value, locale)}
                    </span>
                  )}
                  <Tip
                    show={hover === i}
                    align={i === 0 ? "start" : i >= data.length - 2 ? "end" : "center"}
                    lines={[{ value: format(d.value), label: d.detail }]}
                  />
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex justify-around text-caption text-ink-muted" aria-hidden="true">
          {data.map((d) => (
            <span key={d.label} className="flex-1 text-center">
              {d.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* Horizontal bars -------------------------------------------------------------------- */

export type BarRow = {
  key: string;
  label: string;
  value: number;
  valueLabel: string;
  tip: { value: string; label: string }[];
  muted?: boolean;
  fill?: string;
  href?: string;
};

export function BarList({ rows, max, accent = "var(--viz-accent)" }: { rows: BarRow[]; max?: number; accent?: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const top = max ?? Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="flex flex-col">
      {rows.map((r) => {
        const inner = (
          <>
            <span className="min-w-0 flex-1 truncate text-small">{r.label}</span>
            <span className="relative flex w-[46%] flex-none items-center gap-3">
              <span className="block h-2.5 min-w-0 flex-1 rounded-[3px] bg-surface-200">
                <span
                  className={`block h-full rounded-[3px] transition-transform ${hover === r.key ? "scale-y-110" : ""}`}
                  style={{ width: `${Math.max(4, (r.value / top) * 100)}%`, background: r.muted ? "var(--viz-context)" : (r.fill ?? accent) }}
                />
              </span>
              <span className="min-w-14 flex-none whitespace-nowrap text-right text-small font-medium tabular-nums">{r.valueLabel}</span>
              <Tip show={hover === r.key} lines={r.tip} />
            </span>
          </>
        );
        const handlers = {
          onMouseEnter: () => setHover(r.key),
          onMouseLeave: () => setHover(null),
          onFocus: () => setHover(r.key),
          onBlur: () => setHover(null),
        };
        return (
          <li key={r.key}>
            {r.href ? (
              <Link href={r.href} {...handlers} className="flex min-h-control items-center gap-3 lg:min-h-[38px] border-b border-line text-ink no-underline outline-offset-2 hover:bg-fill-hover">
                {inner}
              </Link>
            ) : (
              <div tabIndex={0} {...handlers} className="flex min-h-control items-center gap-3 lg:min-h-[38px] border-b border-line outline-offset-2">
                {inner}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Legend for an accent + context pair. Always shown when both appear. */
export function Legend({ items }: { items: { label: string; muted?: boolean }[] }) {
  return (
    <div className="flex flex-wrap gap-4 text-caption text-ink-muted">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: i.muted ? "var(--viz-context)" : "var(--viz-accent)" }} aria-hidden="true" />
          {i.label}
        </span>
      ))}
    </div>
  );
}
