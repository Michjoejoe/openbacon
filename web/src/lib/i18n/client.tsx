"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { UiLocale } from "./locales";
import { formatterFor } from "./format-bound";
import { messagesFor } from "./messages";

// The language reaches client components through context. The dictionaries themselves hold
// functions, which can't cross from server to client, so the client imports them directly.
const LocaleContext = createContext<UiLocale>("en");

export function I18nProvider({ locale, children }: { locale: UiLocale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export const useLocale = () => useContext(LocaleContext);
export const useT = () => messagesFor(useContext(LocaleContext));
export const useFormat = () => formatterFor(useContext(LocaleContext));
