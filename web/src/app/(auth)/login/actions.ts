"use server";

import { redirect } from "next/navigation";
import { ssoEnabled } from "@/lib/auth/config";
import { emailDomain } from "@/lib/auth/domain";
import { safeNext } from "@/lib/auth/routes";
import { siteUrl } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { status: "idle" | "sent" | "error"; message?: string; email?: string };

async function callbackUrl(next: string) {
  return `${await siteUrl()}/auth/callback?next=${encodeURIComponent(safeNext(next))}`;
}

// Microsoft and Google. Microsoft is set up in Supabase against the "organizations" tenant,
// so only work and school accounts can sign in, never personal Microsoft accounts.
export async function signInWithProvider(formData: FormData) {
  const provider = formData.get("provider") === "google" ? "google" : "azure";
  const next = String(formData.get("next") ?? "/");
  const supabase = await createClient();
  if (!supabase) redirect("/");

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: await callbackUrl(next),
      // Smallest scopes that give us a name and a work email.
      scopes: "openid email profile",
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url) redirect(`/login?error=provider&next=${encodeURIComponent(next)}`);
  redirect(data.url);
}

// A one-time sign-in link by email. For partners, the DPO and others outside the
// customer's Microsoft or Google tenant.
export async function sendMagicLink(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const next = String(formData.get("next") ?? "/");
  const t = (await getT()).auth.actions;
  if (!emailDomain(email)) return { status: "error", message: t.validEmail, email };

  const supabase = await createClient();
  if (!supabase) return { status: "error", message: t.notConnected, email };

  const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: await callbackUrl(next) } });
  // Same answer whether or not the address is known, so the form can't be used to look people up.
  if (error && error.status !== 422) return { status: "error", message: t.linkFailed, email };
  return { status: "sent", email };
}

// SAML SSO for customers on Growth with their own identity provider set up in Supabase.
export async function signInWithSso(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const next = String(formData.get("next") ?? "/");
  const domain = emailDomain(email);
  const t = (await getT()).auth.actions;
  if (!domain) return { status: "error", message: t.enterWorkEmail, email };

  const supabase = ssoEnabled() ? await createClient() : null;
  if (!supabase) return { status: "error", message: t.noSso, email };

  const { data, error } = await supabase.auth.signInWithSSO({ domain, options: { redirectTo: await callbackUrl(next) } });
  if (error || !data?.url) return { status: "error", message: t.ssoNotFound, email };
  redirect(data.url);
}

// A password for those who have set one under Settings. Same answer for a wrong password and
// an unknown address, so the form can't be used to look people up.
export async function signInWithPassword(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/");
  const t = (await getT()).auth.actions;
  if (!emailDomain(email) || !password) return { status: "error", message: t.enterBoth, email };

  const supabase = await createClient();
  if (!supabase) return { status: "error", message: t.notConnected, email };

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { status: "error", message: t.wrong, email };
  redirect(safeNext(next));
}
