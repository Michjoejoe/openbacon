import "server-only";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { isProduction } from "./config";
import { adminMember } from "./member";
import { getSession } from "./session";

// Viewers read the register and the overview. Everything that sets Bacon up or changes it is
// for admins. Row-level security enforces the same in the database; these stop the rest.
// Demo mode has no accounts, so the demo user counts as admin.
export async function isAdmin() {
  const session = await getSession();
  if (session.mode === "demo") return !isProduction();
  return (await adminMember()) !== null;
}

/** For pages: viewers go back to the overview. */
export async function requireAdmin() {
  if (!(await isAdmin())) redirect("/");
}

/** For routes: a response to return, or null when the caller is an admin. */
export async function adminOnly() {
  return (await isAdmin()) ? null : NextResponse.json({ error: "Only an admin can do this." }, { status: 403 });
}
