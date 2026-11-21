"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { demoEdits, getAccount, type AccountMember, type AccountView } from "@/lib/account";
import { adminMember, currentMember, type Member } from "@/lib/auth/member";
import { ownRoleChange, type Role } from "@/lib/auth/roles";
import { getSession, siteUrl } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isUiLocale } from "@/lib/i18n/locales";
import { getLocale, getT, LOCALE_COOKIE } from "@/lib/i18n/server";
import { MIN_GROUP_SIZE } from "@/lib/privacy";
import { headcount, MAX_DEPARTMENTS } from "@/lib/validate";

export type SaveState = { status: "idle" | "saved" | "error"; message?: string };

const MIN_PASSWORD = 12;
const COUNTRIES = new Set(["DK", "SE", "NO", "FI"]);
const LOCALES = new Set(["da", "sv", "no", "fi", "en"]);
const failed = (message: string): SaveState => ({ status: "error", message });
const errors = async () => (await getT()).settings.errors;
const couldNotSave = async () => failed((await errors()).couldNotSave);

function saved(): SaveState {
  revalidatePath("/", "layout");
  return { status: "saved" };
}

// Demo mode has no members table: the role picked on this page decides, and edits stay in
// memory. Signed in, the database membership decides and RLS checks it again.
async function adminAccount(): Promise<{ demo: true; account: AccountView } | { demo: false; account: AccountView; member: Member } | null> {
  const account = await getAccount();
  if (!account) return null;
  if (account.demo) return account.role === "admin" ? { demo: true, account } : null;
  const member = await adminMember();
  return member ? { demo: false, account, member } : null;
}

// Sets or changes the password of the person who is signed in.
export async function setPassword(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const password = String(formData.get("password") ?? "");
  const t = await errors();
  if (password.length < MIN_PASSWORD) return failed(t.passwordLength(MIN_PASSWORD));

  const supabase = await createClient();
  if (!supabase) return failed(t.signInNotConnected);

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return failed(error.code === "same_password" ? t.samePassword : t.passwordFailed);
  return { status: "saved" };
}

export async function saveProfile(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  const t = await errors();
  if (!name) return failed(t.enterName);
  const account = await getAccount();
  if (!account) return couldNotSave();

  // A disabled field isn't sent, so no role means it stays as it is.
  const role = (formData.get("role") === "viewer" ? "viewer" : formData.get("role") === "admin" ? "admin" : account.role) satisfies Role;
  const change = ownRoleChange(account.role, role, account.members.filter((m) => m.role === "admin").length, await getLocale());
  if (!change.ok) return failed(change.message);

  // The person's own language. Kept in a cookie too, so the login page speaks it next time.
  const language = formData.get("language");
  const locale = isUiLocale(language) ? language : null;
  if (locale) (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });

  if (account.demo) {
    const members = account.members.map((m) => (m.isYou ? { ...m, role, name } : m));
    demoEdits.baconAccount = { ...demoEdits.baconAccount, name, role, members };
    revalidatePath("/", "layout");
    return saved();
  }
  const member = await currentMember();
  if (!member) return couldNotSave();
  const { error } = await member.supabase.rpc("set_my_name", { p_org: member.orgId, p_name: name });
  if (error) return couldNotSave();
  if (locale) {
    const { error: langError } = await member.supabase.rpc("set_my_language", { p_org: member.orgId, p_locale: locale });
    if (langError) return couldNotSave();
  }
  if (role !== account.role) {
    const you = account.members.find((m) => m.isYou);
    const { error: roleError } = await member.supabase.from("members").update({ role }).eq("id", you!.id).eq("org_id", member.orgId);
    if (roleError) return couldNotSave();
  }
  // The language is read in the root layout, so the whole app re-renders in it.
  revalidatePath("/", "layout");
  return saved();
}

export async function saveOrganisation(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const name = String(formData.get("name") ?? "").trim().slice(0, 120);
  const sizeText = String(formData.get("size") ?? "").trim();
  const size = sizeText ? Number(sizeText) : null;
  const country = String(formData.get("country") ?? "");
  const locale = String(formData.get("locale") ?? "");
  const t = await errors();
  if (name.length < 2) return failed(t.enterOrgName);
  if (size !== null && (!Number.isInteger(size) || size < 1)) return failed(t.wholeNumber);
  if (!COUNTRIES.has(country) || !LOCALES.has(locale)) return couldNotSave();

  const admin = await adminAccount();
  if (!admin) return failed((await errors()).onlyAdmin);
  if (admin.demo) {
    demoEdits.baconAccount = { ...demoEdits.baconAccount, org: { ...demoEdits.baconAccount?.org, name, size, country, locale } };
    return saved();
  }
  const { error } = await admin.member.supabase.from("organizations").update({ name, size, country, locale }).eq("id", admin.member.orgId);
  return error ? couldNotSave() : saved();
}

export async function savePrivacy(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const minGroupSize = Number(formData.get("minGroupSize"));
  // The floor protects employees, so no organisation can go below it.
  if (!Number.isInteger(minGroupSize) || minGroupSize < MIN_GROUP_SIZE || minGroupSize > 50) return failed((await errors()).minGroupRange(MIN_GROUP_SIZE));

  const admin = await adminAccount();
  if (!admin) return failed((await errors()).onlyAdmin);
  if (admin.demo) {
    demoEdits.baconAccount = { ...demoEdits.baconAccount, org: { ...demoEdits.baconAccount?.org, minGroupSize } };
    return saved();
  }
  const { error } = await admin.member.supabase.from("organizations").update({ min_group_size: minGroupSize }).eq("id", admin.member.orgId);
  return error ? couldNotSave() : saved();
}

/** Admins change other members. Never themselves, so an organisation always keeps an admin. */
export async function changeMember(id: string, change: "admin" | "viewer" | "remove"): Promise<SaveState> {
  const admin = await adminAccount();
  if (!admin) return failed((await errors()).onlyAdmin);
  const { account } = admin;
  const target = account.members.find((m) => m.id === id);
  if (!target || target.isYou) return failed((await errors()).ownAccess);

  if (admin.demo) {
    const members: AccountMember[] = change === "remove" ? account.members.filter((m) => m.id !== id) : account.members.map((m) => (m.id === id ? { ...m, role: change } : m));
    demoEdits.baconAccount = { ...demoEdits.baconAccount, members };
    return saved();
  }
  const query = admin.member.supabase.from("members");
  const { error } = await (change === "remove" ? query.delete() : query.update({ role: change })).eq("id", id).eq("org_id", admin.member.orgId);
  return error ? couldNotSave() : saved();
}

export async function createInvite(role: "admin" | "viewer"): Promise<{ url?: string; message?: string }> {
  const admin = await adminAccount();
  const t = await getT();
  if (!admin) return { message: t.settings.errors.onlyAdminInvite };
  if (admin.demo) return { message: t.settings.errors.signInToInvite };
  const { data, error } = await admin.member.supabase.from("invites").insert({ org_id: admin.member.orgId, role }).select("token").single();
  if (error || !data) return { message: t.settings.failed };
  return { url: `${await siteUrl()}/invite/${data.token}` };
}

/** Someone with a matching work email asked to join. They always start as a viewer. */
export async function answerJoinRequest(id: string, approve: boolean): Promise<{ ok: boolean; message?: string }> {
  const admin = await adminMember();
  const t = await getT();
  if (!admin) return { ok: false, message: t.settings.errors.onlyAdminDo };
  const { supabase, orgId } = admin;

  const { data: request } = await supabase.from("join_requests").select("user_id, display_name").eq("id", id).eq("org_id", orgId).maybeSingle();
  if (!request) return { ok: false, message: t.settings.errors.requestGone };
  if (approve) {
    const { error } = await supabase.from("members").insert({ org_id: orgId, user_id: request.user_id, display_name: request.display_name, role: "viewer" });
    if (error) return { ok: false, message: t.settings.failed };
  }
  await supabase.from("join_requests").delete().eq("id", id);
  revalidatePath("/settings");
  return { ok: true };
}

/** Keeps the organisation's departments in step with what the AI lead saves in the editor. */
export async function saveDepartments(departments: { name: string; people: number | null }[]): Promise<SaveState> {
  if ((await getSession()).mode === "demo") return saved();
  const admin = await adminMember();
  if (!admin) return failed((await errors()).onlyAdmin);
  const rows = departments
    .filter((d) => typeof d?.name === "string" && d.name.trim())
    .slice(0, MAX_DEPARTMENTS)
    .map((d) => ({ org_id: admin.orgId, name: d.name.trim().slice(0, 80), headcount: headcount(d.people) }));
  const { error } = await admin.supabase.from("teams").upsert(rows, { onConflict: "org_id,name" });
  return error ? couldNotSave() : saved();
}
