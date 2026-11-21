import "server-only";
import { cache } from "react";
import { createClient } from "../supabase/server";
import { getSession, type Membership, type Session } from "./session";

export type Member = {
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>;
  orgId: string;
  role: Membership["role"];
  userId: string;
};

// The organisation the app works on. Fase 1 has one organisation per person, so the oldest
// membership is the active one. Change it here, and only here, when switching orgs arrives.
export function activeMembership(session: Session): Membership | null {
  return session.mode === "signed-in" ? (session.memberships[0] ?? null) : null;
}

// The signed-in member with a client that runs under their RLS. Null in demo mode, signed
// out, or without a membership. Cached per request, like getSession.
export const currentMember = cache(loadMember);

async function loadMember(): Promise<Member | null> {
  const session = await getSession();
  const membership = activeMembership(session);
  if (session.mode !== "signed-in" || !membership) return null;
  const supabase = await createClient();
  if (!supabase) return null;
  return { supabase, orgId: membership.orgId, role: membership.role, userId: session.user.id };
}

/** The current member if they are an admin. Demo mode has no member, so this is null there. */
export async function adminMember(): Promise<Member | null> {
  const member = await currentMember();
  return member?.role === "admin" ? member : null;
}
