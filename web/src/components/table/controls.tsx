"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useT } from "@/lib/i18n/client";
import { ChevronDown } from "../ui";
import { useDismiss } from "../use-dismiss";

/* Search ------------------------------------------------------------------ */

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const t = useT();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  // Update the view shortly after typing stops, not on every key.
  useEffect(() => {
    if (text === value) return;
    const t = setTimeout(() => onChange(text), 250);
    return () => clearTimeout(t);
  }, [text, value, onChange]);

  return (
    <label className="relative flex h-11 min-w-[200px] flex-1 items-center sm:max-w-[260px]">
      <span className="sr-only">{t.ideas.table.search}</span>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="absolute left-3.5 text-ink-muted">
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-4-4" />
      </svg>
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        className="h-full w-full rounded-lg border border-line-strong bg-surface-100 pl-10 pr-4 text-small outline-none placeholder:text-ink-subtle hover:border-ink focus:border-ink focus:bg-surface-100"
      />
    </label>
  );
}

/* Tabs with counts ---------------------------------------------------------- */

export function CountTabs<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string; count: number }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="tablist" aria-label={label} className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
      <div className="flex min-w-max gap-1 border-b border-line">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onChange(o.value)}
              className={`-mb-px flex min-h-control flex-none cursor-pointer items-center gap-2 border-b-2 px-3 text-small ${
                on ? "border-ink font-semibold text-ink" : "border-transparent font-medium text-ink-muted hover:text-ink"
              }`}
            >
              {o.label}
              <span className={`rounded-pill px-1.5 text-caption font-semibold ${on ? "bg-primary text-primary-ink" : "bg-surface-200 text-ink"}`}>{o.count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* Filter dropdown ------------------------------------------------------------ */

export function FilterMenu({
  label,
  summary,
  children,
}: {
  label: string;
  summary: string | null;
  children: ReactNode;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  // No summary, or "All", means nothing is filtered, so the button stays quiet. Prefer passing null.
  const active = !!summary && summary !== t.ideas.table.all && summary !== "All";

  useDismiss(ref, open, () => setOpen(false));

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={`flex min-h-control cursor-pointer items-center gap-1.5 rounded-pill border px-3.5 text-meta font-medium lg:min-h-9 ${
          active ? "border-ink bg-primary text-primary-ink" : "border-line-strong bg-surface-100 text-ink hover:border-ink"
        }`}
      >
        <span className={active ? "text-primary-ink/70" : ""}>{label}</span>
        {active && <span className="max-w-[160px] truncate">{summary}</span>}
        <ChevronDown open={open} />
      </button>
      {open && (
        <div id={id} className="fixed inset-x-4 z-30 mt-2 rounded-lg lg:absolute lg:inset-x-auto lg:left-0 lg:top-full lg:min-w-[220px] border border-line bg-surface-100 p-2 shadow-float">
          {children}
        </div>
      )}
    </div>
  );
}

export function MenuOption({ checked, onChange, children, type = "checkbox" }: { checked: boolean; onChange: () => void; children: ReactNode; type?: "checkbox" | "radio" }) {
  return (
    <button
      type="button"
      role={type === "checkbox" ? "menuitemcheckbox" : "menuitemradio"}
      aria-checked={checked}
      onClick={onChange}
      className="flex min-h-control w-full cursor-pointer items-center gap-3 rounded-md px-3 text-left text-small hover:bg-surface-200"
    >
      <span
        className={`flex h-5 w-5 flex-none items-center justify-center ${type === "radio" ? "rounded-pill" : "rounded-xs"} ${
          checked ? "bg-primary text-primary-ink" : "border border-line-strong bg-surface-100"
        }`}
        aria-hidden="true"
      >
        {checked && (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        )}
      </span>
      {children}
    </button>
  );
}

/* Result line and empty state ---------------------------------------------- */

export function ResultLine({ children, onClear }: { children: ReactNode; onClear: (() => void) | null }) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-ink-muted" role="status">
      <span>{children}</span>
      {onClear && (
        <button type="button" onClick={onClear} className="cursor-pointer font-semibold text-ink underline underline-offset-2">
          {t.ideas.table.clearFilters}
        </button>
      )}
    </div>
  );
}

export function EmptyResult({ what, onClear }: { what: string; onClear: () => void }) {
  const t = useT();
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line px-6 py-12 text-center">
      <p className="text-card-title font-semibold">{t.ideas.table.noMatch(what)}</p>
      <button type="button" onClick={onClear} className="min-h-control cursor-pointer rounded-md bg-primary px-3.5 text-small font-semibold text-primary-ink">
        {t.ideas.table.clearFilters}
      </button>
    </div>
  );
}

/* Detail panel --------------------------------------------------------------- */

export function DetailPanel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const t = useT();
  const panel = useRef<HTMLDivElement>(null);
  // Callers pass a new onClose on every render; keep the latest in a ref so the effect
  // below runs once and never pulls focus out of an input inside the panel.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close.current();
      // Keep Tab inside the dialog.
      if (e.key !== "Tab" || !panel.current) return;
      const focusable = panel.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button type="button" aria-label={t.common.close} onClick={onClose} className="absolute inset-0 cursor-default bg-overlay" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="relative flex h-full w-full glass-panel max-w-[440px] flex-col overflow-y-auto border-l border-line bg-surface-100 shadow-overlay outline-none"
      >
        <div className="sticky top-0 z-10 flex items-center justify-end border-b border-line bg-surface-100/70 px-4 py-2 backdrop-blur">
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-pill text-ink hover:bg-fill-hover"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="flex flex-col gap-6 px-6 pb-10 pt-4">{children}</div>
      </div>
    </div>
  );
}

/** A thin bar showing a value against the largest in the list. */
export function Bar({ value, max, color = "bg-primary" }: { value: number; max: number; color?: string }) {
  return (
    <span className="block h-1.5 w-full overflow-hidden rounded-pill bg-fill-active" aria-hidden="true">
      <span className={`block h-full rounded-pill ${color}`} style={{ width: `${max ? Math.max(4, (value / max) * 100) : 0}%` }} />
    </span>
  );
}

/** The first row of a multi-select menu: ticked when nothing is picked, and clicking it clears the picks. */
export function AllOption({ label, checked, onSelect }: { label: string; checked: boolean; onSelect: () => void }) {
  return (
    <div className="mb-1 border-b border-line pb-1">
      <MenuOption type="radio" checked={checked} onChange={onSelect}>
        <span className="font-semibold">{label}</span>
      </MenuOption>
    </div>
  );
}
