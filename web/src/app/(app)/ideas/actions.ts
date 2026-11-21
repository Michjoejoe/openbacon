"use server";

import { revalidatePath } from "next/cache";
import { getAccount } from "@/lib/account";
import { adminMember } from "@/lib/auth/member";
import { writeBrief } from "@/lib/brief-agent";
import { getT } from "@/lib/i18n/server";
import type { Messages } from "@/lib/i18n/messages";
import { getUseCaseDetail } from "@/lib/mapping/use-cases";
import { normalizeBrief, SECTION_IDS, type Brief, type SectionId } from "@/lib/use-case-brief";
import type { UseCaseStatus } from "@/lib/types";
import type { InterviewLanguage } from "@/lib/interview/types";

export type IdeaResult = { ok: boolean; message?: string };

// Pilot and Rolled out need an owner, so they aren't set here: nothing goes live without one.
const EDITABLE_STATUSES: UseCaseStatus[] = ["new", "stopped", "rejected"];
// Evaluate after four weeks: does it save the time it promised?
const PILOT_DAYS = 28;

/** A failed result with a message in the reader's language. */
async function fail(pick: (t: Messages) => string = (t) => t.common.couldNotSave): Promise<IdeaResult> {
  return { ok: false, message: pick(await getT()) };
}

function done(): IdeaResult {
  revalidatePath("/ideas");
  return { ok: true };
}

export async function saveIdea(id: string, input: { title: string; description: string; team: string | null; status: UseCaseStatus | null }): Promise<IdeaResult> {
  const admin = await adminMember();
  if (!admin) return fail((t) => t.common.onlyAdmin);
  const title = input.title.trim().slice(0, 120);
  if (!title) return fail((t) => t.ideas.errors.giveTitle);
  if (input.status && !EDITABLE_STATUSES.includes(input.status)) return fail();

  const { supabase, orgId } = admin;
  let team: { team_id: string | null } | object = {};
  if (input.team) {
    const { data } = await supabase.from("teams").select("id").eq("org_id", orgId).eq("name", input.team).maybeSingle();
    if (data) team = { team_id: data.id };
  }
  const { error } = await supabase
    .from("use_cases")
    .update({ title, description: input.description.trim().slice(0, 500), ...(input.status ? { status: input.status } : {}), edited_at: new Date().toISOString(), ...team })
    .eq("id", id)
    .eq("org_id", orgId);
  return error ? fail() : done();
}

/** A pilot always has an owner and a date to evaluate it. The quick version, from the top three. */
export async function startPilot(id: string, ownerMemberId: string): Promise<IdeaResult> {
  const admin = await adminMember();
  if (!admin) return fail((t) => t.ideas.errors.onlyAdminPilot);
  const evaluate = new Date(Date.now() + PILOT_DAYS * 86_400_000).toISOString().slice(0, 10);
  // Pilot, status and owner in one transaction; the database checks the owner's organisation.
  const { error } = await admin.supabase.rpc("start_pilot", {
    p_use_case: id,
    p_owner: ownerMemberId,
    p_start: null,
    p_evaluate: evaluate,
    p_success_metric: null,
    p_testers: null,
    p_builder: null,
    p_brief: null,
  });
  if (error) return fail();
  return refresh(id);
}

/** Moves everything behind one use case to another, then removes the first. One transaction. */
export async function mergeIdea(fromId: string, intoId: string): Promise<IdeaResult> {
  const admin = await adminMember();
  if (!admin) return fail((t) => t.common.onlyAdmin);
  if (fromId === intoId) return fail();
  const { error } = await admin.supabase.rpc("merge_use_cases", { p_from: fromId, p_into: intoId });
  return error ? fail() : done();
}

/** The answers behind it stay, set aside, so grouping doesn't bring the idea back. One transaction. */
export async function deleteIdea(id: string): Promise<IdeaResult> {
  const admin = await adminMember();
  if (!admin) return fail((t) => t.common.onlyAdmin);
  const { error } = await admin.supabase.rpc("delete_use_case", { p_id: id });
  return error ? fail() : done();
}

/* The brief and the pilot ------------------------------------------------------ */

const refresh = (id: string): IdeaResult => {
  revalidatePath(`/ideas/${id}`);
  revalidatePath("/ideas");
  revalidatePath("/");
  return { ok: true };
};

/** Bacon writes the brief from the answers behind the use case. Overwrites an earlier draft. */
export async function generateBrief(id: string): Promise<IdeaResult> {
  const admin = await adminMember();
  if (!admin) return fail((t) => t.ideas.errors.onlyAdminDo);
  if (!process.env.ANTHROPIC_API_KEY) return fail((t) => t.ideas.errors.noClaudeKey);
  const detail = await getUseCaseDetail(id);
  if (!detail) return fail();
  const { supabase, orgId } = admin;
  const account = await getAccount();
  if (!account) return fail();
  const { data: round } = await supabase.from("mapping_rounds").select("industry").eq("org_id", orgId).order("created_at", { ascending: false }).limit(1).maybeSingle();

  let brief: Brief;
  try {
    brief = await writeBrief({
      orgName: account.org.name,
      industry: round?.industry ?? null,
      employees: account.org.size,
      title: detail.useCase.title,
      description: detail.useCase.description,
      team: detail.useCase.team,
      teamHeadcount: detail.teamHeadcount,
      estHoursPerYear: detail.useCase.estHoursPerYear,
      mentions: detail.useCase.mentions,
      answersInTeam: detail.answersInTeam,
      findings: detail.findings,
      // Briefs are shared by everyone in the organisation, so its language decides.
      language: account.org.locale as InterviewLanguage,
    });
  } catch (error) {
    console.error("[brief]", error instanceof Error ? error.message : "failed");
    return fail((t) => t.ideas.errors.briefFailed);
  }
  const { error } = await supabase
    .from("use_cases")
    .update({ brief, brief_confirmed: [], brief_written_at: new Date().toISOString(), risk_class: brief.risk.riskClass })
    .eq("id", id)
    .eq("org_id", orgId);
  if (error) return fail();
  refresh(id);
  return { ok: true };
}

async function currentBrief(id: string) {
  const admin = await adminMember();
  if (!admin) return null;
  const { data } = await admin.supabase.from("use_cases").select("brief, brief_confirmed").eq("id", id).eq("org_id", admin.orgId).maybeSingle();
  if (!data?.brief) return null;
  return { ...admin, brief: data.brief as Brief, confirmed: (data.brief_confirmed ?? []) as SectionId[] };
}

/** Saves the AI lead's edit to one section, and marks it confirmed. */
export async function saveBriefSection(id: string, section: SectionId, values: Record<string, string | number>, confirm: boolean): Promise<IdeaResult> {
  if (!SECTION_IDS.includes(section)) return fail();
  const current = await currentBrief(id);
  if (!current) return fail((t) => t.ideas.errors.onlyAdminDo);
  const brief = normalizeBrief({ ...current.brief, [section]: { ...current.brief[section], ...values } });
  const confirmed = confirm ? [...new Set([...current.confirmed, section])] : current.confirmed;
  const { error } = await current.supabase.from("use_cases").update({ brief, brief_confirmed: confirmed, risk_class: brief.risk.riskClass }).eq("id", id).eq("org_id", current.orgId);
  if (error) return fail();
  refresh(id);
  return { ok: true };
}

export async function confirmBriefSections(id: string, sections: SectionId[]): Promise<IdeaResult> {
  const current = await currentBrief(id);
  if (!current) return fail((t) => t.ideas.errors.onlyAdminDo);
  const confirmed = [...new Set([...current.confirmed, ...sections.filter((s) => SECTION_IDS.includes(s))])];
  const { error } = await current.supabase.from("use_cases").update({ brief_confirmed: confirmed }).eq("id", id).eq("org_id", current.orgId);
  if (error) return fail();
  refresh(id);
  return { ok: true };
}

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

/** A pilot with a plan: an owner, dates, what counts as success, and who helps test. */
export async function startPilotPlan(
  id: string,
  plan: { ownerId: string; start: string; evaluate: string; successMetric: string; testers: string[] },
): Promise<IdeaResult> {
  const admin = await adminMember();
  if (!admin) return fail((t) => t.ideas.errors.onlyAdminPilot);
  const { supabase, orgId } = admin;
  const { data: owner } = await supabase.from("members").select("id").eq("org_id", orgId).eq("id", plan.ownerId).maybeSingle();
  if (!owner) return fail((t) => t.ideas.errors.chooseOwner);
  if (!isDate(plan.start) || !isDate(plan.evaluate) || plan.evaluate <= plan.start) return fail((t) => t.ideas.errors.evaluateAfterStart);
  const successMetric = plan.successMetric.trim().slice(0, 200);
  if (!successMetric) return fail((t) => t.ideas.errors.saySuccess);
  const testers = plan.testers.map((t) => t.trim().slice(0, 120)).filter(Boolean).slice(0, 20).join(", ") || null;

  const { data: useCase } = await supabase.from("use_cases").select("brief").eq("id", id).eq("org_id", orgId).maybeSingle();
  if (!useCase) return fail();
  const brief = useCase.brief as Brief | null;
  const nextBrief = brief ? normalizeBrief({ ...brief, pilot: { ...brief.pilot, start: plan.start, evaluate: plan.evaluate, successMetric } }) : null;
  // Pilot, status, owner and the brief's dates in one transaction.
  const { error } = await supabase.rpc("start_pilot", {
    p_use_case: id,
    p_owner: owner.id,
    p_start: plan.start,
    p_evaluate: plan.evaluate,
    p_success_metric: successMetric,
    p_testers: testers,
    p_builder: brief?.build.builder ?? null,
    p_brief: nextBrief,
  });
  if (error) return fail();
  return refresh(id);
}
