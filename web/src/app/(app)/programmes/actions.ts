"use server";

import { getProfile } from "@/lib/interview/profiles";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/auth/guard";
import { getT } from "@/lib/i18n/server";
import { getAccount } from "@/lib/account";
import { parseConfig } from "@/lib/programmes/config";
import { cleanCompany, IMPORT_BATCH, nameKey, validEmail } from "@/lib/programmes/import";
import { addCompany, companyNames, createProgramme, openStage, renewInvites, setConsent, setContact, setShare } from "@/lib/programmes/store";
import type { NewCompany } from "@/lib/programmes/types";

export type ActionResult = { ok: boolean; id?: string; message?: string };

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

export async function createProgrammeAction(input: { name: string; scope: string; respondentMode: string; startsOn: string; endsOn: string; config: unknown }): Promise<ActionResult> {
  const t = (await getT()).programmes.form.errors;
  if (!(await isAdmin())) return { ok: false, message: (await getT()).common.onlyAdmin };
  const name = String(input.name ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
  if (!name) return { ok: false, message: t.name };
  if (!isDate(input.startsOn) || !isDate(input.endsOn) || input.endsOn <= input.startsOn) return { ok: false, message: t.dates };
  const config = parseConfig(input.config);
  // A new programme only gets a method that is still offered.
  if (!config || getProfile(config.profile.id, config.profile.version)?.retired) return { ok: false, message: t.failed };
  const id = await createProgramme({
    name,
    scope: input.scope === "cluster" ? "cluster" : "single",
    respondentMode: input.respondentMode === "ambassador" ? "ambassador" : "employees",
    startsOn: input.startsOn,
    endsOn: input.endsOn,
    config,
  });
  if (!id) return { ok: false, message: t.failed };
  revalidatePath("/programmes");
  return { ok: true, id };
}

export async function addCompanyAction(programmeId: string, input: NewCompany): Promise<ActionResult> {
  const t = await getT();
  if (!(await isAdmin())) return { ok: false, message: t.common.onlyAdmin };
  const company = cleanCompany(input);
  if (!company.name) return { ok: false, message: t.programmes.form.errors.name };
  if (!validEmail(company.contactEmail)) return { ok: false, message: t.programmes.flow.invite.emailNeeded };
  // The company's one department, named in the programme's language.
  const locale = (await getAccount())?.org.locale ?? "da";
  const result = await addCompany(programmeId, company, locale === "da" ? "Hele virksomheden" : "Whole company");
  if (result !== "ok") return { ok: false, message: result === "ownEmail" ? t.programmes.flow.invite.ownEmail : t.common.couldNotSave };
  revalidatePath(`/programmes/${programmeId}`);
  return { ok: true };
}

export type ImportBatchResult = { ok: boolean; added: string[]; skipped: string[]; ownEmail: string[]; failed: string[] };

/**
 * Adds one small batch from an imported list. The browser sends the batches in turn, so a long
 * list never runs into a time limit. Companies already in the programme are skipped, so the same
 * list can safely be run again.
 */
export async function importCompaniesAction(programmeId: string, input: NewCompany[]): Promise<ImportBatchResult> {
  const none = { ok: false, added: [], skipped: [], ownEmail: [], failed: [] };
  if (!(await isAdmin()) || !Array.isArray(input) || input.length > IMPORT_BATCH) return none;
  const existing = await companyNames(programmeId);
  if (!existing) return none;
  const taken = new Set(existing.map(nameKey));
  const locale = (await getAccount())?.org.locale ?? "da";
  const result: ImportBatchResult = { ok: true, added: [], skipped: [], ownEmail: [], failed: [] };
  for (const raw of input) {
    const company = cleanCompany(raw ?? {});
    if (!company.name || !validEmail(company.contactEmail)) {
      result.failed.push(company.name);
      continue;
    }
    if (taken.has(nameKey(company.name))) {
      result.skipped.push(company.name);
      continue;
    }
    taken.add(nameKey(company.name));
    const done = await addCompany(programmeId, company, locale === "da" ? "Hele virksomheden" : "Whole company");
    result[done === "ok" ? "added" : done].push(company.name);
  }
  revalidatePath(`/programmes/${programmeId}`);
  return result;
}

export async function openStageAction(programmeId: string, stage: string, orgIds?: string[]): Promise<ActionResult & { opened?: number; failed?: number }> {
  const t = await getT();
  if (!(await isAdmin())) return { ok: false, message: t.common.onlyAdmin };
  if (stage !== "baseline" && stage !== "end" && stage !== "followup") return { ok: false, message: t.common.couldNotSave };
  const ids = Array.isArray(orgIds) ? orgIds.filter((x): x is string => typeof x === "string").slice(0, 1000) : undefined;
  const result = await openStage(programmeId, stage, ids);
  if (!result) return { ok: false, message: t.common.couldNotSave };
  revalidatePath(`/programmes/${programmeId}`);
  return { ok: true, ...result };
}

export async function renewInvitesAction(programmeId: string, orgIds: string[]): Promise<ActionResult & { renewed?: number; skipped?: number }> {
  const t = await getT();
  if (!(await isAdmin())) return { ok: false, message: t.common.onlyAdmin };
  const ids = Array.isArray(orgIds) ? [...new Set(orgIds.filter((x): x is string => typeof x === "string"))].slice(0, 1000) : [];
  if (!ids.length) return { ok: false, message: t.common.couldNotSave };
  const renewed = await renewInvites(programmeId, ids);
  if (renewed === null) return { ok: false, message: t.common.couldNotSave };
  revalidatePath(`/programmes/${programmeId}`, "layout");
  return { ok: true, renewed, skipped: ids.length - renewed };
}

/** Corrects a company's contact. The new person gets a new invitation, and the old link stops. */
export async function setContactAction(programmeId: string, orgId: string, name: string, email: string): Promise<ActionResult> {
  const t = await getT();
  const f = t.programmes.flow.invite;
  if (!(await isAdmin())) return { ok: false, message: t.common.onlyAdmin };
  const contact = cleanCompany({ contactName: name, contactEmail: email });
  if (!validEmail(contact.contactEmail)) return { ok: false, message: f.emailNeeded };
  const result = await setContact(programmeId, orgId, contact.contactName, contact.contactEmail);
  if (result !== "ok") return { ok: false, message: result === "ownEmail" ? f.ownEmail : result === "taken" ? f.skipped(1) : t.common.couldNotSave };
  revalidatePath(`/programmes/${programmeId}`, "layout");
  return { ok: true };
}

export async function consentAction(programmeId: string, give: boolean): Promise<ActionResult> {
  const t = await getT();
  const ok = await setConsent(programmeId, give);
  if (!ok) return { ok: false, message: t.common.couldNotSave };
  revalidatePath("/programmes");
  return { ok: true };
}

export async function shareAction(programmeId: string, on: boolean): Promise<ActionResult> {
  const t = await getT();
  if (!(await isAdmin())) return { ok: false, message: t.common.onlyAdmin };
  if (!(await setShare(programmeId, on))) return { ok: false, message: t.common.couldNotSave };
  revalidatePath(`/programmes/${programmeId}`);
  return { ok: true };
}
