// The languages the admin app speaks. Employees get more (see lib/interview/copy.ts); the
// admin app starts with Danish and English, and others fall back to English.

export const UI_LOCALES = ["da", "en"] as const;
export type UiLocale = (typeof UI_LOCALES)[number];

export const isUiLocale = (v: unknown): v is UiLocale => typeof v === "string" && (UI_LOCALES as readonly string[]).includes(v);

/** An organisation's language (da, sv, no, fi, en) as the admin app's language. */
export const uiLocaleFor = (orgLocale: string | null | undefined): UiLocale => (orgLocale === "da" ? "da" : "en");

/** The first supported language in an Accept-Language header, or null. */
export function fromAcceptLanguage(header: string | null | undefined): UiLocale | null {
  for (const part of (header ?? "").split(",")) {
    const tag = part.split(";")[0]?.trim().toLowerCase() ?? "";
    // Norwegian and Swedish readers get Danish rather than English: closer, and understood.
    if (tag.startsWith("da") || tag.startsWith("nb") || tag.startsWith("no") || tag.startsWith("nn")) return "da";
    if (tag.startsWith("en")) return "en";
  }
  return null;
}

export const LANGUAGE_NAMES: Record<UiLocale, string> = { da: "Dansk", en: "English" };
