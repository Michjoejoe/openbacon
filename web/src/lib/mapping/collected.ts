import "server-only";
import { currentMember } from "../auth/member";
import { MIN_GROUP_SIZE } from "../privacy";
import { one } from "../supabase/relation";
import { createClient } from "../supabase/server";
import { buildCollected, type Collected } from "./collected-build";
import { memory } from "./demo";
import { getRound } from "./round";

export type { Collected } from "./collected-build";

/** What the latest round collected, for the Overview. Raw answers are admin-only in the database. */
export async function getCollected(): Promise<Collected | null> {
  const current = await getRound();
  if (!current) return null;
  const supabase = await createClient();

  if (!supabase) {
    const round = memory.baconRound;
    if (!round) return null;
    return buildCollected(
      {
        answers: round.answers.map((a) => ({ id: a.key, team: a.team })),
        findings: round.answers.flatMap((a) => a.cards.map((c) => ({ answer: a.key, title: c.title, minutes: c.minutesPerWeek, aiInUse: c.aiInUse ?? null }))),
        tools: round.answers.flatMap((a) => (a.tools ?? []).map((t) => ({ answer: a.key, name: t.name }))),
        insights: round.answers.flatMap((a) => (a.insights ?? []).map((i) => ({ answer: a.key, kind: i.kind, text: i.text }))),
      },
      MIN_GROUP_SIZE,
    );
  }

  const org = await currentMember();
  if (!org || org.role !== "admin") return null;
  const { data: round } = await supabase.from("mapping_rounds").select("id").eq("org_id", org.orgId).eq("token", current.round.token).maybeSingle();
  if (!round) return null;
  const [interviews, findings, tools, insights] = await Promise.all([
    supabase.from("interviews").select("id, teams(name)").eq("round_id", round.id).eq("status", "completed"),
    supabase.from("interview_findings").select("task, minutes_per_week, ai_in_use, interview_id, interviews!inner(round_id)").eq("interviews.round_id", round.id).is("dismissed_at", null),
    supabase.from("interview_tools").select("name, interview_id, interviews!inner(round_id)").eq("interviews.round_id", round.id),
    supabase.from("interview_insights").select("kind, text, interview_id, interviews!inner(round_id)").eq("interviews.round_id", round.id),
  ]);
  return buildCollected(
    {
      answers: (interviews.data ?? []).map((i) => ({ id: i.id as string, team: one(i.teams as unknown as { name: string } | { name: string }[])?.name ?? "" })),
      findings: (findings.data ?? []).map((f) => ({ answer: f.interview_id as string, title: f.task as string, minutes: (f.minutes_per_week as number | null) ?? 0, aiInUse: f.ai_in_use as boolean | null })),
      tools: (tools.data ?? []).map((t) => ({ answer: t.interview_id as string, name: t.name as string })),
      insights: (insights.data ?? []).map((x) => ({ answer: x.interview_id as string, kind: x.kind as string, text: x.text as string })),
    },
    current.progress.minGroupSize,
  );
}
