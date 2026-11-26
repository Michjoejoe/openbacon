import "server-only";
import { cache } from "react";
import { getAccount } from "../account";
import { currentMember } from "../auth/member";
import { DEFAULT_MINUTES, isMinutes, MAX_FOCUS, MAX_POINTS, storedPoints, type RoundPlan } from "../interview/plan";
import { purposeOr } from "../interview/purposes";
import { siteUrl } from "../auth/session";
import { createClient } from "../supabase/server";
import { memory, type DemoRound } from "./demo";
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

/**
 * A follow-up keeps its baseline's question, purpose, goal, length and points with their depth and
 * rules, so before and after measure the same things. Only new points are added (still at most
 * five of the AI lead's own), and the background can change.
 */
export function inheritPlan(base: { question: string; purpose: StartRoundInput["purpose"] } & RoundPlan, input: StartRoundInput): StartRoundInput {
  const known = new Set(base.points.map((p) => p.text.toLowerCase()));
  const room = Math.max(0, MAX_FOCUS - base.points.filter((p) => !p.standard).length);
  const added = input.plan.points.filter((p) => !p.standard && !known.has(p.text.toLowerCase())).slice(0, room);
  return {
    ...input,
    purpose: base.purpose,
    question: base.question,
    plan: { minutes: base.minutes, goal: base.goal, points: [...base.points, ...added].slice(0, MAX_POINTS), context: input.plan.context },
  };
}

/** Starts a round and fills the catalogue with suggestions. Returns false when not allowed. */
export async function startRound(start: StartRoundInput): Promise<boolean> {
  const today = new Date().toISOString().slice(0, 10);
  const supabase = await createClient();
  if (!supabase) {
    // A follow-up needs a round that has ended.
    // The round before stays behind this one, so the history keeps it. A follow-up needs it ended.
    const before = memory.baconRound && !memory.baconRound.open ? memory.baconRound : null;
    if (start.followUp && !before) return false;
    const previous = start.followUp ? before : null;
    const input = previous ? inheritPlan(previous, start) : start;
    memory.baconRound = {
      token: crypto.randomUUID().replaceAll("-", "").slice(0, 24),
      purpose: input.purpose,
      question: input.question,
      deadline: input.deadline,
      open: true,
      published: false,
      departments: input.departments,
      industry: input.industry,
      ideas: previous ? previous.ideas : seedIdeas(input, today),
      answers: [],
      ...input.plan,
      followUp: !!previous,
      startedOn: today,
      // The whole chain stays, so earlier rounds keep their page in the history.
      previous: before,
    };
    return true;
  }

  const org = await currentMember();
  if (org?.role !== "admin") return false;
  // A round past its deadline still counts as open until something closes it.
  await supabase.from("mapping_rounds").update({ status: "closed" }).eq("org_id", org.orgId).eq("status", "open").lt("deadline", today);
  let input = start;
  let follows: string | null = null;
  if (start.followUp) {
    const { data: base } = await supabase
      .from("mapping_rounds")
      .select("*")
      .eq("org_id", org.orgId)
      .eq("status", "closed")
      .is("programme_id", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!base) return false;
    follows = base.id;
    const purpose = purposeOr(base.purpose);
    input = inheritPlan(
      { question: base.question, purpose, minutes: isMinutes(base.minutes) ? base.minutes : DEFAULT_MINUTES, points: storedPoints(base.points, purpose, start.language), goal: base.goal ?? null, context: base.context ?? null },
      start,
    );
  }
  const { error: teamsError } = await supabase
    .from("teams")
    .upsert(input.departments.map((d) => ({ org_id: org.orgId, name: d.name, headcount: d.people })), { onConflict: "org_id,name" });
  if (teamsError) return false;
  const { error } = await supabase.from("mapping_rounds").insert({
    org_id: org.orgId,
    purpose: input.purpose,
    question: input.question,
    deadline: input.deadline,
    industry: input.industry,
    minutes: input.plan.minutes,
    points: input.plan.points,
    goal: input.plan.goal,
    context: input.plan.context,
    follows_round_id: follows,
  });
  if (error) return false;
  if (follows) return true;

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

export type LoadedRound = { round: MappingRound; url: string; progress: MappingProgress };

// Cached per request: the layout and the page both ask.
export const getRound = cache(() => loadRound(null));
/** One of the organisation's own rounds by its token, for the page of an earlier round. */
export const getRoundAt = cache((token: string) => loadRound(token));

/** The demo keeps the latest round in memory and the ones it followed up on behind it. */
export function demoChain(): DemoRound[] {
  const out: DemoRound[] = [];
  for (let r = memory.baconRound ?? null; r; r = r.previous ?? null) out.push(r);
  return out;
}

async function loadRound(token: string | null): Promise<LoadedRound | null> {
  const base = await siteUrl();
  const supabase = await createClient();
  if (!supabase) {
    const round = token ? demoChain().find((r) => r.token === token) : memory.baconRound;
    if (!round) return null;
    return { round, url: `${base}/i/${round.token}`, progress: demoProgress(round) };
  }

  const org = await currentMember();
  if (!org) return null;
  // All columns, so a database without the purpose column yet still reads as an AI round.
  // Only the organisation's own rounds: a programme's stages live under Indsats.
  let query = supabase.from("mapping_rounds").select("*").eq("org_id", org.orgId).is("programme_id", null);
  if (token) query = query.eq("token", token);
  const { data } = await query.order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!data) return null;
  const round: MappingRound = {
    token: data.token,
    question: data.question,
    purpose: purposeOr(data.purpose),
    deadline: data.deadline,
    open: data.status === "open" && data.deadline >= new Date().toISOString().slice(0, 10),
    published: !!data.published_at,
    // A database without the plan columns yet reads as Bacon's defaults.
    minutes: isMinutes(data.minutes) ? data.minutes : DEFAULT_MINUTES,
    points: storedPoints(data.points, purposeOr(data.purpose), (await getAccount())?.org.locale ?? "en"),
    goal: data.goal ?? null,
    context: data.context ?? null,
    followUp: !!data.follows_round_id,
  };
  return { round, url: `${base}/i/${data.token}`, progress: await dbProgress(org.orgId, data.id) };
}

export type RoundSummary = { token: string; purpose: MappingRound["purpose"]; followUp: boolean; open: boolean; published: boolean; deadline: string; startedOn: string; responses: number };

/** The organisation's own rounds, newest first: the history under Interviews. */
export async function listRounds(): Promise<RoundSummary[]> {
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);
  if (!supabase) {
    return demoChain().map((r) => ({ token: r.token, purpose: r.purpose, followUp: !!r.followUp, open: r.open, published: r.published, deadline: r.deadline, startedOn: r.startedOn ?? r.deadline, responses: r.answers.length }));
  }
  const org = await currentMember();
  if (!org) return [];
  const { data } = await supabase.from("mapping_rounds").select("*").eq("org_id", org.orgId).is("programme_id", null).order("created_at", { ascending: false }).limit(24);
  return Promise.all(
    (data ?? []).map(async (r) => ({
      token: r.token,
      purpose: purposeOr(r.purpose),
      followUp: !!r.follows_round_id,
      open: r.status === "open" && r.deadline >= today,
      published: !!r.published_at,
      deadline: r.deadline,
      startedOn: String(r.created_at).slice(0, 10),
      responses: (await dbProgress(org.orgId, r.id)).responses,
    })),
  );
}
