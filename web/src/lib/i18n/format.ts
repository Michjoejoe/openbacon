import type { UiLocale } from "./locales";

// Numbers, money, dates and lists in the reader's language. Pure, so the same functions work
// on the server and in the browser. Formatters are cached per language.

const intl = { da: "da-DK", en: "en-GB" } as const satisfies Record<UiLocale, string>;
const cache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat | Intl.ListFormat>();

function get<T extends Intl.NumberFormat | Intl.DateTimeFormat | Intl.ListFormat>(key: string, make: () => T): T {
  let f = cache.get(key) as T | undefined;
  if (!f) cache.set(key, (f = make()));
  return f;
}

export const formatNumber = (n: number, locale: UiLocale) => get(`n:${locale}`, () => new Intl.NumberFormat(intl[locale])).format(n);

/** "12.770 kr." in Danish, "DKK 12,770" in English. */
export const formatDkk = (n: number, locale: UiLocale) => (locale === "da" ? `${formatNumber(n, locale)} kr.` : `DKK ${formatNumber(n, locale)}`);

const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);

/** 2 Nov 2026 / 2. nov. 2026 */
export const formatDate = (iso: string, locale: UiLocale) =>
  get(`d:${locale}`, () => new Intl.DateTimeFormat(intl[locale], { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })).format(day(iso));

/** 2 Nov / 2. nov. Short enough for a chart axis. */
export const shortDate = (iso: string, locale: UiLocale) =>
  get(`s:${locale}`, () => new Intl.DateTimeFormat(intl[locale], { day: "numeric", month: "short", timeZone: "UTC" })).format(day(iso));

/** 2 November / 2. november */
export const longDate = (iso: string, locale: UiLocale) =>
  get(`l:${locale}`, () => new Intl.DateTimeFormat(intl[locale], { day: "numeric", month: "long", timeZone: "UTC" })).format(day(iso));

/** November / november */
export const monthLong = (iso: string, locale: UiLocale) => get(`m:${locale}`, () => new Intl.DateTimeFormat(intl[locale], { month: "long", timeZone: "UTC" })).format(day(iso));

/** "Sales, Finance and HR" / "Sales, Finance og HR" */
export const list = (items: string[], locale: UiLocale) => get(`list:${locale}`, () => new Intl.ListFormat(intl[locale], { type: "conjunction" })).format(items);

/** One word for 1, another for everything else. Enough for Danish and English. */
export const plural = (n: number, one: string, other: string) => (n === 1 ? one : other);
