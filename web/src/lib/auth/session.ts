import "server-only";
import { headers } from "next/headers";
import { cache } from "react";
import { one } from "../supabase/relation";
import { createClient } from "../supabase/server";

export type Membership = { orgId: string; orgName: string; role: "admin" | "viewer"; displayName: string };
export type SessionUser = { id: string; email: string; name: string };

export type Session =
  | { mode: "demo" }
  | { mode: "signed-out" }
  | { mode: "signed-in"; user: SessionUser; memberships: Membership[] };

// Who is using the app right now. "demo" means Supabase isn't configured and the
// app runs on test data as the demo user. Cached per request: layouts, pages and helpers
// all ask, and each call would otherwise go to Supabase Auth again.
export const getSession = cache(loadSession);

async function loadSession(): Promise<Session> {
  const supabase = await createClient();
  if (!supabase) return { mode: "demo" };

  // Verified claims from the session token: no extra call to the Auth server when the
  // project signs with asymmetric keys (the middleware has already refreshed the token).
  const { data: auth } = await supabase.auth.getClaims();
  const claims = auth?.claims;
  if (!claims?.sub) return { mode: "signed-out" };
  const user = { id: claims.sub, email: typeof claims.email === "string" ? claims.email : "", user_metadata: (claims.user_metadata ?? {}) as Record<string, string | undefined> };

  // RLS only returns rows from organisations the person is a member of.
  const { data } = await supabase.from("members").select("org_id, role, display_name, organizations(name)").eq("user_id", user.id).order("created_at");
  const memberships: Membership[] = (data ?? []).map((row) => {
    const org = one(row.organizations as { name?: string } | { name?: string }[] | null);
    return { orgId: row.org_id, orgName: org?.name ?? "", role: row.role, displayName: row.display_name };
  });

  const meta = user.user_metadata ?? {};
  const email = user.email ?? "";
  return {
    mode: "signed-in",
    user: { id: user.id, email, name: meta.full_name ?? meta.name ?? email.split("@")[0] },
    memberships,
  };
}

// The site's own address, for OAuth and magic-link redirects. Set NEXT_PUBLIC_SITE_URL in
// production so a forged Host header can't change where Supabase sends people back to.
export async function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
