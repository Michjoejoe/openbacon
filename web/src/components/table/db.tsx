"use client";

import Link from "next/link";
import type { SortDir } from "@/lib/views";
import { useT } from "@/lib/i18n/client";
import { initials } from "@/lib/text";

// Building blocks for database-style views: saved views as tabs, quiet filter chips,
// column headers with a small icon for the kind of value, in Bacon's colours.

/* Saved views ---------------------------------------------------------------- */

export function ViewTabs({ tabs, active }: { tabs: { id: string; label: string; count: number; href: string }[]; active: string | null }) {
  const t = useT();
  return (
    <nav aria-label={t.ideas.table.views} className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
      <ul className="flex min-w-max gap-1 border-b border-line">
        {tabs.map((t) => {
          const on = t.id === active;
          return (
            <li key={t.id}>
              <Link
                href={t.href}
                scroll={false}
                replace
                aria-current={on ? "page" : undefined}
                className={`relative -mb-px flex min-h-control items-center gap-2 border-b-2 px-3 text-small no-underline ${
                  on ? "border-ink font-semibold text-ink" : "border-transparent font-medium text-ink-muted hover:text-ink"
                }`}
              >
                {t.label}
                <span className={`rounded-pill px-1.5 text-caption font-semibold ${on ? "bg-primary text-primary-ink" : "bg-surface-200 text-ink"}`}>{t.count}</span>
              </Link>
            </li>
          );
        })}
        {active === null && (
          <li>
            <span className="-mb-px flex min-h-control items-center border-b-2 border-ink px-3 text-small font-semibold">{t.ideas.table.customView}</span>
          </li>
        )}
      </ul>
    </nav>
  );
}

/* Column header with a property icon -------------------------------------------- */

export type PropKind = "text" | "person" | "select" | "list" | "number" | "money" | "flag";

export function PropIcon({ kind }: { kind: PropKind }) {
  const common = { width: 14, height: 14, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (kind) {
    case "text":
      return (
        <svg {...common}>
          <path d="M4 7V5h16v2M9 19h6M12 5v14" />
        </svg>
      );
    case "person":
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
        </svg>
      );
    case "select":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M8 11l4 4 4-4" />
        </svg>
      );
    case "list":
      return (
        <svg {...common}>
          <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
        </svg>
      );
    case "number":
      return (
        <svg {...common}>
          <path d="M5 9h14M5 15h14M10 4L8 20M16 4l-2 16" />
        </svg>
      );
    case "money":
      return (
        <svg {...common}>
          <rect x="3" y="6" width="18" height="12" rx="2" />
          <circle cx="12" cy="12" r="2.5" />
        </svg>
      );
    case "flag":
      return (
        <svg {...common}>
          <path d="M5 21V4h11l-2 4 2 4H5" />
        </svg>
      );
  }
}

export function DbHeader<S extends string>({
  label,
  kind,
  sortKey,
  sort,
  dir,
  onSort,
  align = "left",
}: {
  label: string;
  kind: PropKind;
  sortKey?: S;
  sort?: S;
  dir?: SortDir;
  onSort?: (key: S) => void;
  align?: "left" | "right";
  last?: boolean; // kept for callers; tables have no column lines
}) {
  const active = !!sortKey && sort === sortKey;
  const inner = (
    <>
      <PropIcon kind={kind} />
      {label}
      {active && (
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {dir === "asc" ? <path d="M6 15l6-6 6 6" /> : <path d="M6 9l6 6 6-6" />}
        </svg>
      )}
    </>
  );
  return (
    <th
      scope="col"
      aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : sortKey ? "none" : undefined}
      className={`h-10 whitespace-nowrap px-2 text-meta font-medium text-ink-muted`}
    >
      {sortKey && onSort ? (
        <button
          type="button"
          onClick={() => onSort(sortKey)}
          className={`flex h-9 w-full cursor-pointer items-center gap-1.5 rounded-sm px-1.5 hover:bg-fill-hover ${align === "right" ? "justify-end" : ""} ${active ? "text-ink" : ""}`}
        >
          {inner}
        </button>
      ) : (
        <span className={`flex h-9 items-center gap-1.5 px-1.5 ${align === "right" ? "justify-end" : ""}`}>{inner}</span>
      )}
    </th>
  );
}

/** A person property: initials in a grey circle, then the name. */
export function OwnerName({ name }: { name: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className="flex h-6 w-6 flex-none items-center justify-center rounded-pill bg-fill-active text-caption font-semibold" aria-hidden="true">
        {initials(name)}
      </span>
      <span className="truncate">{name}</span>
    </span>
  );
}
