import "server-only";
import { cache } from "react";
import { currentMember } from "../auth/member";
import { purposeOr } from "../interview/purposes";
import { siteUrl } from "../auth/session";
import { createClient } from "../supabase/server";
import { memory } from "./demo";
import { dbProgress, demoProgress } from "./progress";
import { seedCatalogue, seedIdeas } from "./seed";
import type { MappingProgress, MappingRound, StartRoundInput } from "./types";

// The AI lead's side of a round. With Supabase it lives in the database behind row-level
// security; without it, in memory.

/** Shares the result with everyone who has the link, and closes the round. */
export async function publishRound(): Promise<boolean> {
  const supabase = await createClient();
  if (!supabase) {
    if (!memory.baconRound) return false;
    memory.baconRound.published = true;
    memory.baconRound.open = false;
    return true;
  }
  const org = await currentMember();
  if (org?.role !== "admin") return false;
  const { data: rounds } = await supabase.from("mapping_rounds").select("id").eq("org_id", org.orgId).order("created_at", { ascending: false }).limit(1);
  const id = rounds?.[0]?.id;
  if (!id) return false;
  const { error } = await supabase.from("mapping_rounds").update({ status: "closed", published_at: new Date().toISOString() }).eq("id", id);
  return !error;
}

/** Starts a round and fills the catalogue with suggestions. Returns false when not allowed. */
export async function startRound(input: StartRoundInput): Promise<boolean> {
  const today = new Date().toISOString().slice(0, 10);
  const supabase = await createClient();
  if (!supabase) {
    memory.baconRound = { token: crypto.randomUUID().replaceAll("-", "").slice(0, 24), purpose: input.purpose, question: input.question, deadline: input.deadline, open: true, published: false, departments: input.departments, industry: input.industry, ideas: seedIdeas(input, today), answers: [] };
    return true;
  }

  const org = await currentMember();
  if (org?.role !== "admin") return false;
  // A round past its deadline still counts as open until something closes it.
  await supabase.from("mapping_rounds").update({ status: "closed" }).eq("org_id", org.orgId).eq("status", "open").lt("deadline", today);
  const { error: teamsError } = await supabase
    .from("teams")
    .upsert(input.departments.map((d) => ({ org_id: org.orgId, name: d.name, headcount: d.people })), { onConflict: "org_id,name" });
  if (teamsError) return false;
  const { error } = await supabase.from("mapping_rounds").insert({ org_id: org.orgId, purpose: input.purpose, question: input.question, deadline: input.deadline, industry: input.industry });
  if (error) return false;

  await seedCatalogue(org.orgId, input);
  return true;
}

/** The organisation's own departments, when it has saved any. */
export async function savedTeams(): Promise<string[]> {
  const supabase = await createClient();
  const org = supabase ? await currentMember() : null;
  if (!supabase || !org) return [];
  const { data } = await supabase.from("teams").select("name").eq("org_id", org.orgId).order("name");
  return (data ?? []).map((t) => t.name);
}

// Cached per request: the layout and the page both ask.
export const getRound = cache(loadRound);

async function loadRound(): Promise<{ round: MappingRound; url: string; progress: MappingProgress } | null> {
  const base = await siteUrl();
  const supabase = await createClient();
  if (!supabase) {
    const round = memory.baconRound;
    if (!round) return null;
    return { round, url: `${base}/i/${round.token}`, progress: demoProgress(round) };
  }

  const org = await currentMember();
  if (!org) return null;
  const { data } = await supabase
    .from("mapping_rounds")
    // All columns, so a database without the purpose column yet still reads as an AI round.
    .select("*")
    .eq("org_id", org.orgId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  const round = { token: data.token, question: data.question, purpose: purposeOr(data.purpose), deadline: data.deadline, open: data.status === "open" && data.deadline >= new Date().toISOString().slice(0, 10), published: !!data.published_at };
  return { round, url: `${base}/i/${data.token}`, progress: await dbProgress(org.orgId, data.id) };
}
