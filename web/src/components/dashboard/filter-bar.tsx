"use client";

import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { DEFAULT_FILTERS, describePeriod, filtersToParams, RANGES, rangeLabel as nameRange, type DashboardFilters } from "@/lib/dashboard-filters";
import { useFormat, useLocale, useT } from "@/lib/i18n/client";
import { AllOption, FilterMenu, MenuOption } from "../table/controls";

/**
 * One row of filters above the dashboard: period first, then departments, then
 * the previous period is always compared. Every number below follows them, and they live in the URL.
 */
export function FilterBar({
  filters,
  departments,
  months,
  available,
}: {
  filters: DashboardFilters;
  departments: string[];
  months: string[];
  available: string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [deptSearch, setDeptSearch] = useState("");
  const locale = useLocale();
  const t = useT().overview.filters;

  const go = (next: Partial<DashboardFilters>) => {
    const p = filtersToParams({ ...filters, ...next });
    startTransition(() => router.replace(p.toString() ? `${pathname}?${p}` : pathname, { scroll: false }));
  };

  const shownDepts = useMemo(
    () => departments.filter((d) => d.toLowerCase().includes(deptSearch.trim().toLowerCase())),
    [departments, deptSearch],
  );
  const changed = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);
  const rangeLabel = filters.range === "custom" ? describePeriod(months, locale) : nameRange(filters.range, locale);

  return (
    <div className={`flex flex-col gap-2 transition-opacity ${pending ? "opacity-60" : ""}`} aria-busy={pending}>
      <div className="flex flex-wrap items-center gap-2">
        <FilterMenu label={t.period} summary={rangeLabel}>
          {RANGES.filter((r) => r.id !== "custom").map((r) => (
            <MenuOption key={r.id} type="radio" checked={filters.range === r.id} onChange={() => go({ range: r.id })}>
              {nameRange(r.id, locale)}
            </MenuOption>
          ))}
          <div className="mt-1 flex flex-col gap-2 border-t border-line px-3 pb-1 pt-3">
            <span className="text-caption font-medium text-ink-muted">{t.customPeriod}</span>
            <div className="flex items-center gap-2">
              <MonthSelect
                label={t.from}
                value={filters.range === "custom" ? filters.from : months[0]}
                options={available}
                onChange={(from) => go({ range: "custom", from, to: filters.range === "custom" ? filters.to : months[months.length - 1] })}
              />
              <span aria-hidden="true" className="text-ink-muted">–</span>
              <MonthSelect
                label={t.to}
                value={filters.range === "custom" ? filters.to : months[months.length - 1]}
                options={available}
                onChange={(to) => go({ range: "custom", to, from: filters.range === "custom" ? filters.from : months[0] })}
              />
            </div>
          </div>
        </FilterMenu>

        <FilterMenu
          label={t.departments}
          summary={filters.depts.length ? (filters.depts.length === 1 ? filters.depts[0] : t.selected(filters.depts.length)) : t.all}
        >
          <label className="mb-1 flex h-10 items-center rounded-lg border border-line-strong bg-surface-100 px-3 focus-within:border-ink">
            <span className="sr-only">{t.searchDepartments}</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="flex-none text-ink-muted">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
            <input
              autoFocus
              value={deptSearch}
              onChange={(e) => setDeptSearch(e.target.value)}
              placeholder={t.searchDepartments}
              className="h-full min-w-0 flex-1 bg-transparent pl-2 text-small outline-none"
            />
          </label>
          {!deptSearch.trim() && <AllOption label={t.allDepartments} checked={filters.depts.length === 0} onSelect={() => go({ depts: [] })} />}
          <div className="max-h-[260px] overflow-y-auto">
            {shownDepts.length === 0 && <p className="px-3 py-2 text-small text-ink-muted">{t.noMatch}</p>}
            {shownDepts.map((d) => (
              <MenuOption
                key={d}
                checked={filters.depts.includes(d)}
                onChange={() => go({ depts: filters.depts.includes(d) ? filters.depts.filter((x) => x !== d) : [...filters.depts, d] })}
              >
                {d}
              </MenuOption>
            ))}
          </div>
        </FilterMenu>

        {changed && (
          <button type="button" onClick={() => go(DEFAULT_FILTERS)} className="min-h-control cursor-pointer rounded-pill px-3 text-meta font-medium underline underline-offset-2 lg:min-h-9">
            {t.reset}
          </button>
        )}
      </div>
      <p className="sr-only" role="status">
        {t.showing(describePeriod(months, locale), filters.depts.length ? filters.depts.join(", ") : t.allDepartments.toLowerCase())}
      </p>
    </div>
  );
}

function MonthSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  const f = useFormat();
  return (
    <label className="flex flex-1 flex-col gap-1 text-caption text-ink-muted">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-10 rounded-lg border border-line-strong bg-surface-100 px-2 text-small text-ink outline-none focus:border-ink">
        {options.map((m) => (
          <option key={m} value={m}>
            {`${f.month(`${m}-15`)} ${m.slice(0, 4)}`}
          </option>
        ))}
      </select>
    </label>
  );
}
