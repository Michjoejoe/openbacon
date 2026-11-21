import { da } from "./da";
import { en, type Messages } from "./en";
import type { UiLocale } from "./locales";

const messages: Record<UiLocale, Messages> = { da, en };

/** The dictionary for a language. Pure, so server and client components can both use it. */
export const messagesFor = (locale: UiLocale): Messages => messages[locale];

export type { Messages };
