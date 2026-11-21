import { monthLong } from "./i18n/format";
import type { UiLocale } from "./i18n/locales";
import { messagesFor } from "./i18n/messages";

// The dashboard's filters: a period and departments. The previous period is always compared.
// All of it lives in the URL, so a shared link shows the same slice.

export const RANGES = [
  { id: "month", months: 1 },
  { id: "3m", months: 3 },
  { id: "6m", months: 6 },
  { id: "ytd", months: null },
  { id: "12m", months: 12 },
  { id: "all", months: null },
  { id: "custom", months: null },
] as const;

export type RangeId = (typeof RANGES)[number]["id"];

export type DashboardFilters = { range: RangeId; from: string; to: string; depts: string[] };

export const DEFAULT_FILTERS: DashboardFilters = { range: "6m", from: "", to: "", depts: [] };

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export function parseFilters(p: URLSearchParams): DashboardFilters {
  const range = (RANGES.map((r) => r.id) as string[]).includes(p.get("range") ?? "") ? (p.get("range") as RangeId) : DEFAULT_FILTERS.range;
  const from = MONTH.test(p.get("from") ?? "") ? p.get("from")! : "";
  const to = MONTH.test(p.get("to") ?? "") ? p.get("to")! : "";
  return {
    range: range === "custom" && (!from || !to) ? DEFAULT_FILTERS.range : range,
    from,
    to,
    depts: (p.get("dept") ?? "").split(",").map((d) => d.trim()).filter(Boolean),
  };
}

export function filtersToParams(f: DashboardFilters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.range !== DEFAULT_FILTERS.range) p.set("range", f.range);
  if (f.range === "custom") {
    p.set("from", f.from);
    p.set("to", f.to);
  }
  if (f.depts.length) p.set("dept", f.depts.join(","));
  return p;
}

/* Months ------------------------------------------------------------------------ */

export function addMonths(ym: string, n: number) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthsBetween(from: string, to: string) {
  const out: string[] = [];
  for (let m = from; m <= to && out.length < 120; m = addMonths(m, 1)) out.push(m);
  return out;
}

/** The months in the chosen period, and the same number of months just before it. */
export function resolvePeriod(f: DashboardFilters, current: string, earliest: string) {
  let from: string;
  let to = current;
  const preset = RANGES.find((r) => r.id === f.range);
  if (f.range === "custom") {
    from = f.from <= f.to ? f.from : f.to;
    to = f.from <= f.to ? f.to : f.from;
  } else if (f.range === "ytd") {
    from = `${current.slice(0, 4)}-01`;
  } else if (f.range === "all") {
    from = earliest;
  } else {
    from = addMonths(current, -((preset?.months ?? 6) - 1));
  }
  const months = monthsBetween(from, to);
  const previous = f.range === "all" ? null : monthsBetween(addMonths(from, -months.length), addMonths(from, -1));
  return { months, previous };
}

/** The name of a preset period, e.g. "Last 6 months" / "Seneste 6 måneder". */
export const rangeLabel = (id: RangeId, locale: UiLocale) => messagesFor(locale).overview.ranges[id];

/** "Nov 2026" / "nov 2026". The long month name cut to three letters reads well in both languages. */
export const monthShort = (ym: string, locale: UiLocale) => `${monthLong(`${ym}-15`, locale).slice(0, 3)} ${ym.slice(0, 4)}`;

export function describePeriod(months: string[], locale: UiLocale) {
  if (months.length === 0) return "";
  const fmt = (ym: string) => monthShort(ym, locale);
  return months.length === 1 ? fmt(months[0]) : `${fmt(months[0])} – ${fmt(months[months.length - 1])}`;
}

export function describeFilters(f: DashboardFilters, months: string[], locale: UiLocale) {
  const t = messagesFor(locale).overview;
  const range = f.range === "custom" ? t.filters.customPeriod : rangeLabel(f.range, locale);
  return [`${range} (${describePeriod(months, locale)})`, f.depts.length ? f.depts.join(", ") : t.filters.allDepartments].join(" · ");
}
