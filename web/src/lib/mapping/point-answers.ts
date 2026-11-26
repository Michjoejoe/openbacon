import "server-only";
import { currentMember } from "../auth/member";
import type { Point } from "../interview/plan";
import { MIN_GROUP_SIZE } from "../privacy";
import { createClient } from "../supabase/server";
import { memory } from "./demo";
import { buildPointAnswers, type PointAnswers, type PointData } from "./point-answers-build";
import { demoChain, getRound, getRoundAt } from "./round";

// "Det svarede de": what the round found per point. Raw answers are admin-only in the database,
// so this only works for admins, and nothing shows until the round has enough answers.

export type { PointAnswers } from "./point-answers-build";

/** For the latest round, or an earlier one by its token. */
export async function getPointAnswers(token?: string): Promise<PointAnswers | null> {
  const current = token ? await getRoundAt(token) : await getRound();
  if (!current) return null;
  const points: Point[] = current.round.points;
  const floor = current.progress.minGroupSize;
  const supabase = await createClient();

  if (!supabase) {
    const round = token ? demoChain().find((r) => r.token === token) : memory.baconRound;
    if (!round) return null;
    const data: PointData = {
      answers: round.answers.length,
      coverage: round.answers.map((a) => a.coverage ?? {}),
      insights: round.answers.flatMap((a) => (a.insights ?? []).map((i) => ({ answer: a.key, kind: i.kind, text: i.text, point: i.point }))),
      tasks: round.answers.flatMap((a) => a.cards.map((c) => ({ answer: a.key, title: c.title, minutes: c.minutesPerWeek }))),
    };
    return buildPointAnswers(points, data, MIN_GROUP_SIZE);
  }

  const org = await currentMember();
  if (!org || org.role !== "admin") return null;
  const { data: round } = await supabase.from("mapping_rounds").select("id").eq("org_id", org.orgId).eq("token", current.round.token).maybeSingle();
  if (!round) return null;
  const [interviews, insights, findings] = await Promise.all([
    supabase.from("interviews").select("id, point_coverage").eq("round_id", round.id).eq("status", "completed"),
    supabase.from("interview_insights").select("interview_id, kind, text, point, interviews!inner(round_id)").eq("interviews.round_id", round.id),
    supabase.from("interview_findings").select("task, minutes_per_week, interview_id, interviews!inner(round_id)").eq("interviews.round_id", round.id).is("dismissed_at", null),
  ]);
  const data: PointData = {
    answers: (interviews.data ?? []).length,
    coverage: (interviews.data ?? []).map((i) => (i.point_coverage as Record<string, string> | null) ?? {}),
    insights: (insights.data ?? []).map((x) => ({ answer: x.interview_id as string, kind: x.kind as string, text: x.text as string, point: x.point as number | null })),
    tasks: (findings.data ?? []).map((f) => ({ answer: f.interview_id as string, title: f.task as string, minutes: (f.minutes_per_week as number | null) ?? 0 })),
  };
  return buildPointAnswers(points, data, floor);
}
