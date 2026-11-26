import { formatDate, formatDkk, formatNumber, list, longDate, monthLong, shortDate } from "./format";
import type { UiLocale } from "./locales";

/** The formatters with the language filled in, for components that format a lot. */
export const formatterFor = (locale: UiLocale) => ({
  number: (n: number) => formatNumber(n, locale),
  dkk: (n: number) => formatDkk(n, locale),
  date: (iso: string) => formatDate(iso, locale),
  shortDate: (iso: string) => shortDate(iso, locale),
  longDate: (iso: string) => longDate(iso, locale),
  month: (iso: string) => monthLong(iso, locale),
  list: (items: string[]) => list(items, locale),
});
export type Formatter = ReturnType<typeof formatterFor>;
