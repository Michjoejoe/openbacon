import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { currentMember } from "../auth/member";
import { one } from "../supabase/relation";
import { chooseLocale } from "./choose";
import { formatterFor } from "./format-bound";
import type { UiLocale } from "./locales";
import { messagesFor } from "./messages";

/** Set when someone picks a language without an account behind it (login page, demo). */
export const LOCALE_COOKIE = "bacon_ui_locale";

// Cached per request: the layout, the page and server actions all ask.
export const getLocale = cache(async (): Promise<UiLocale> => {
  const member = await currentMember();
  let own: string | null = null;
  let org: string | null = null;
  if (member) {
    const { data } = await member.supabase.from("members").select("ui_locale, organizations(locale)").eq("org_id", member.orgId).eq("user_id", member.userId).maybeSingle();
    own = data?.ui_locale ?? null;
    org = one(data?.organizations as { locale: string } | { locale: string }[] | null)?.locale ?? null;
  }
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  return chooseLocale({ own, org, cookie: cookieStore.get(LOCALE_COOKIE)?.value, acceptLanguage: headerStore.get("accept-language") });
});

/** The dictionary for this request, for server components and actions. */
export const getT = async () => messagesFor(await getLocale());

/** Formatters in this request's language. */
export const getFormat = async () => formatterFor(await getLocale());
