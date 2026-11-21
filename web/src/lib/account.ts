import "server-only";
import { cache } from "react";
import { activeMembership } from "./auth/member";
import { getSession } from "./auth/session";
import { getCurrentUser, getMembers, getOrganization } from "./data";
import { MIN_GROUP_SIZE } from "./privacy";
import { createClient } from "./supabase/server";

// The person and organisation behind the Settings page. Signed in it comes from Supabase;
// in demo mode from test data, with changes kept in memory so the page can be tried.

export type AccountOrg = { name: string; size: number | null; country: string; locale: string; minGroupSize: number };
export type AccountMember = { id: string; name: string; email: string | null; role: "admin" | "viewer"; isYou: boolean };
export type AccountView = {
  demo: boolean;
  orgId: string | null;
  name: string;
  email: string;
  role: "admin" | "viewer";
  org: AccountOrg;
  members: AccountMember[];
};

// Survives hot reloads in dev.
export const demoEdits = globalThis as unknown as { baconAccount?: { name?: string; role?: "admin" | "viewer"; org?: Partial<AccountOrg>; members?: AccountMember[] } };

// Cached per request, like getSession.
export const getAccount = cache(loadAccount);

async function loadAccount(): Promise<AccountView | null> {
  const session = await getSession();
  if (session.mode === "signed-out") return null;

  if (session.mode === "demo") {
    const [user, org, members] = await Promise.all([getCurrentUser(), getOrganization(), getMembers()]);
    const edits = demoEdits.baconAccount;
    return {
      demo: true,
      orgId: null,
      name: edits?.name ?? user.name,
      email: user.email,
      role: edits?.role ?? user.role,
      org: { name: org.name, size: org.size, country: "DK", locale: "da", minGroupSize: MIN_GROUP_SIZE, ...edits?.org },
      members: edits?.members ?? members.map((m) => ({ id: m.id, name: m.name, email: m.email, role: m.role, isYou: m.id === user.id })),
    };
  }

  const membership = activeMembership(session);
  const supabase = await createClient();
  if (!membership || !supabase) return null;
  const [{ data: org }, { data: members }] = await Promise.all([
    supabase.from("organizations").select("name, size, country, locale, min_group_size").eq("id", membership.orgId).single(),
    supabase.from("members").select("id, user_id, display_name, role").eq("org_id", membership.orgId).order("created_at"),
  ]);
  return {
    demo: false,
    orgId: membership.orgId,
    name: membership.displayName,
    email: session.user.email,
    role: membership.role,
    org: {
      name: org?.name ?? membership.orgName,
      size: org?.size ?? null,
      country: org?.country ?? "DK",
      locale: org?.locale ?? "en",
      minGroupSize: org?.min_group_size ?? MIN_GROUP_SIZE,
    },
    members: (members ?? []).map((m) => {
      const isYou = m.user_id === session.user.id;
      // Other members' email addresses aren't stored in members.
      return { id: m.id, name: m.display_name, email: isYou ? session.user.email : null, role: m.role, isYou };
    }),
  };
}
