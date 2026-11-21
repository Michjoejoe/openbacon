import { fromAcceptLanguage, isUiLocale, uiLocaleFor, type UiLocale } from "./locales";

/**
 * Which language the admin app speaks to this person: their own choice, then their
 * organisation's language, then the cookie (login page and demo), then the browser.
 */
export function chooseLocale(input: { own?: string | null; org?: string | null; cookie?: string | null; acceptLanguage?: string | null }): UiLocale {
  if (isUiLocale(input.own)) return input.own;
  if (input.org) return uiLocaleFor(input.org);
  if (isUiLocale(input.cookie)) return input.cookie;
  return fromAcceptLanguage(input.acceptLanguage) ?? "en";
}
