import "server-only";
import { cache } from "react";
import { currentMember } from "../auth/member";
import { one } from "../supabase/relation";
import { createClient } from "../supabase/server";

// Pilots, for the Overview.

export type PilotSummary = { useCaseId: string; title: string; owner: string | null; start: string | null; evaluate: string | null; successMetric: string | null };

// Cached per request: the layout and the page both ask.
export const getPilots = cache(loadPilots);

async function loadPilots(): Promise<PilotSummary[]> {
  const supabase = await createClient();
  const org = await currentMember();
  if (!supabase || !org) return [];
  const { data } = await supabase
    .from("pilots")
    .select("start_at, evaluate_at, success_metric, created_at, members(display_name), use_cases!inner(id, title, status, org_id)")
    .eq("use_cases.org_id", org.orgId)
    .eq("use_cases.status", "pilot")
    .order("evaluate_at", { ascending: true });
  // One row per use case: the latest plan wins.
  const seen = new Set<string>();
  const out: PilotSummary[] = [];
  for (const p of data ?? []) {
    const u = one(p.use_cases as { id: string; title: string } | { id: string; title: string }[]);
    const owner = one(p.members as { display_name?: string } | { display_name?: string }[] | null);
    if (!u || seen.has(u.id)) continue;
    seen.add(u.id);
    out.push({ useCaseId: u.id, title: u.title, owner: owner?.display_name ?? null, start: p.start_at, evaluate: p.evaluate_at, successMetric: p.success_metric });
  }
  return out;
}
