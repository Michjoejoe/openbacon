import { becomesUseCase, isFix, type Purpose } from "../interview/purposes";
import "server-only";
import { groupCards } from "../interview/agent";
import { one } from "../supabase/relation";
import { createClient } from "../supabase/server";
import { ACROSS_COMPANY, groupByTitle, hoursPerYear, mostCommon, normTitle, type FindingGroup, type GroupableFinding } from "./catalogue";

// How often the catalogue merges new cards. It also keeps new ideas from appearing one by one.
const GROUP_EVERY_MS = 5 * 60 * 1000;

/** Splits whole hours across findings so the shares add up exactly. */
export function hourShares(findingIds: string[], hours: number) {
  const share = Math.floor(hours / findingIds.length);
  const extra = hours - share * findingIds.length;
  return { share, ids: { larger: findingIds.slice(0, extra), smaller: findingIds.slice(extra) } };
}

/** Turns cards that aren't part of an idea yet into ideas. Runs as the AI lead, under RLS. */
export async function groupNewFindings(orgId: string, round: { id: string; grouped_at: string | null; purpose: Purpose }) {
  if (round.grouped_at && Date.now() - new Date(round.grouped_at).getTime() < GROUP_EVERY_MS) return;
  const supabase = (await createClient())!;
  // Claim the run in one statement, so two requests at the same moment (two admins, or a
  // prefetch while the page renders) can't both group the same answers and count them twice.
  const cutoff = new Date(Date.now() - GROUP_EVERY_MS).toISOString();
  const { data: claimed } = await supabase
    .from("mapping_rounds")
    .update({ grouped_at: new Date().toISOString() })
    .eq("id", round.id)
    .or(`grouped_at.is.null,grouped_at.lt.${cutoff}`)
    .select("id");
  if (!claimed?.length) return;

  // A challenges round reads each finding's fix: only what AI or automation can fix becomes a
  // use case. The rest stays a challenge for the baseline report. (Only such rounds have it.)
  const challenges = round.purpose === "challenges";
  const { data } = await supabase
    .from("interview_findings")
    .select(`id, task, minutes_per_week, suggestion${challenges ? ", fix" : ""}, interviews!inner(round_id, teams(name))`)
    .eq("interviews.round_id", round.id)
    .is("use_case_id", null)
    .is("dismissed_at", null);
  const rows = ((data ?? []) as unknown as { id: string; task: string; minutes_per_week: number | null; suggestion: string | null; fix?: string | null; interviews: unknown }[]).filter((f) =>
    becomesUseCase(round.purpose, isFix(f.fix) ? f.fix : null),
  );
  const findings: GroupableFinding[] = rows.map((f) => {
    const interview = one(f.interviews as unknown as { teams: { name: string } | null } | { teams: { name: string } | null }[]);
    return { id: f.id, task: f.task, team: interview?.teams?.name ?? ACROSS_COMPANY, minutesPerWeek: f.minutes_per_week ?? 0, suggestion: f.suggestion };
  });
  if (!findings.length) return;

  const { data: teams } = await supabase.from("teams").select("id, name").eq("org_id", orgId);
  const teamId = new Map((teams ?? []).map((t) => [t.name, t.id]));
  // New cards join an idea that already exists, so "9 of 11" adds up across answers.
  const { data: existing } = await supabase.from("use_cases").select("id, title, mentions, est_hours_per_year, edited_at").eq("org_id", orgId);
  const ideas = new Map((existing ?? []).map((u) => [normTitle(u.title), u]));

  for (const group of await groupFindings(findings, (existing ?? []).map((u) => u.title))) {
    const match = ideas.get(normTitle(group.existingTitle ?? group.title));
    if (match) {
      // Added in the database, so a concurrent edit can't be overwritten with a stale count.
      await supabase.rpc("add_to_use_case", { p_id: match.id, p_mentions: group.findingIds.length, p_hours: group.hoursPerYear, p_add_hours: !match.edited_at });
      if (match.edited_at) {
        await supabase.from("interview_findings").update({ use_case_id: match.id, counted_hours: null }).in("id", group.findingIds);
        continue;
      }
      // Each finding remembers its whole-hour share, so deleting an answer takes off exactly that.
      const { ids, share } = hourShares(group.findingIds, group.hoursPerYear);
      for (const [hours, part] of [[share + 1, ids.larger], [share, ids.smaller]] as const) {
        if (part.length) await supabase.from("interview_findings").update({ use_case_id: match.id, counted_hours: hours }).in("id", part);
      }
      continue;
    }
    const { data: idea } = await supabase
      .from("use_cases")
      .insert({ org_id: orgId, team_id: teamId.get(group.team) ?? null, title: group.title, description: group.description, est_hours_per_year: group.hoursPerYear, mentions: group.findingIds.length, origin: "typed" })
      .select("id")
      .single();
    if (idea) await supabase.from("interview_findings").update({ use_case_id: idea.id }).in("id", group.findingIds);
  }
}

async function groupFindings(findings: GroupableFinding[], existingTitles: string[]): Promise<FindingGroup[]> {
  if (!process.env.ANTHROPIC_API_KEY) return groupByTitle(findings);
  try {
    const groups = await groupCards(findings.map((f) => (f.suggestion ? `${f.task}: ${f.suggestion}` : f.task)), existingTitles);
    if (!groups) return groupByTitle(findings);
    const placed = new Set<number>();
    const out: FindingGroup[] = [];
    for (const g of groups) {
      const list = g.cardNumbers.filter((n) => findings[n] && !placed.has(n)).map((n) => (placed.add(n), findings[n]));
      if (list.length) out.push({ title: g.title, existingTitle: g.existingTitle, description: g.description, team: mostCommon(list.map((f) => f.team)), findingIds: list.map((f) => f.id), hoursPerYear: hoursPerYear(list.map((f) => f.minutesPerWeek)) });
    }
    // A card Claude left out still counts.
    return [...out, ...groupByTitle(findings.filter((_, i) => !placed.has(i)))];
  } catch (error) {
    console.error("[mapping] grouping failed", error);
    return groupByTitle(findings);
  }
}
