import "server-only";
import { currentMember } from "../auth/member";
import { MIN_GROUP_SIZE } from "../privacy";
import { one } from "../supabase/relation";
import { createClient } from "../supabase/server";
import { memory } from "./demo";
import { demoChain, getRound, getRoundAt } from "./round";

// Progress since the baseline, for a follow-up round. Four measures, each as before and now:
// time on the same tasks, the share who use AI for them, the AI tools in use and how fully the
// round's points were answered. Plus what holds them back. Everything follows the minimum group:
// a task or tool only shows when enough answers named it in both rounds, and nothing shows until
// both rounds have enough answers. Raw answers are admin-only in the database.

type Finding = { answer: string; title: string; minutes: number; aiInUse?: boolean | null };
export type RoundData = { answers: number; findings: Finding[]; tools: { answer: string; name: string }[]; coverage: Record<string, string>[]; blockers: string[] };

export type Progress = {
  minGroupSize: number;
  enough: boolean;
  rows: { title: string; before: number; after: number; aiBefore: number | null; aiAfter: number | null }[];
  savedPerWeek: number | null;
  aiShare: { before: number; after: number } | null;
  tools: { name: string; before: number; after: number }[];
  toolCount: { before: number; after: number };
  points: { before: number; after: number } | null;
  blockers: string[];
};
// The older name, used by the running page.
export type Comparison = Progress;

const key = (s: string) => s.trim().toLowerCase();

/** Per task named by at least `floor` answers: the average minutes and the share using AI. */
export function averages(findings: Finding[], floor: number) {
  const by = new Map<string, { title: string; answers: Set<string>; minutes: number[]; ai: boolean[] }>();
  for (const f of findings) {
    const g = by.get(key(f.title)) ?? { title: f.title.trim(), answers: new Set<string>(), minutes: [], ai: [] };
    g.answers.add(f.answer);
    g.minutes.push(f.minutes);
    if (typeof f.aiInUse === "boolean") g.ai.push(f.aiInUse);
    by.set(key(f.title), g);
  }
  return new Map(
    [...by]
      .filter(([, g]) => g.answers.size >= floor)
      .map(([k, g]) => [k, { title: g.title, answers: g.answers.size, minutes: Math.round(g.minutes.reduce((n, m) => n + m, 0) / g.minutes.length), ai: g.ai.length >= floor ? g.ai.filter(Boolean).length / g.ai.length : null }]),
  );
}

export function compareRounds(before: Finding[], after: Finding[], floor: number) {
  const a = averages(before, floor);
  const b = averages(after, floor);
  return [...a]
    .filter(([k]) => b.has(k))
    .map(([k, x]) => ({ title: x.title, before: x.minutes, after: b.get(k)!.minutes }))
    .sort((x, y) => y.before - x.before);
}

/** How many answers named each tool, for tools at least `floor` answers named. */
function toolCounts(tools: RoundData["tools"], floor: number) {
  const by = new Map<string, { name: string; answers: Set<string> }>();
  for (const t of tools) {
    const g = by.get(key(t.name)) ?? { name: t.name.trim(), answers: new Set<string>() };
    g.answers.add(t.answer);
    by.set(key(t.name), g);
  }
  return new Map([...by].filter(([, g]) => g.answers.size >= floor).map(([k, g]) => [k, { name: g.name, count: g.answers.size }]));
}

/** The share of interviews that answered each point completely, averaged over the points. */
function pointShare(coverage: Record<string, string>[], floor: number) {
  if (coverage.length < floor) return null;
  const points = new Set(coverage.flatMap((c) => Object.keys(c)));
  if (!points.size) return null;
  const shares = [...points].map((p) => coverage.filter((c) => c[p] === "complete").length / coverage.length);
  return shares.reduce((n, s) => n + s, 0) / shares.length;
}

/** The whole comparison. Pure, so it is tested without a database. */
export function buildProgress(before: RoundData, after: RoundData, floor: number): Progress {
  const enough = before.answers >= floor && after.answers >= floor;
  const empty: Progress = { minGroupSize: floor, enough, rows: [], savedPerWeek: null, aiShare: null, tools: [], toolCount: { before: 0, after: 0 }, points: null, blockers: [] };
  if (!enough) return empty;

  const a = averages(before.findings, floor);
  const b = averages(after.findings, floor);
  const rows = [...a]
    .filter(([k]) => b.has(k))
    .map(([k, x]) => ({ title: x.title, before: x.minutes, after: b.get(k)!.minutes, aiBefore: x.ai, aiAfter: b.get(k)!.ai }))
    .sort((x, y) => y.before - x.before);

  const withAi = rows.filter((r) => r.aiBefore !== null && r.aiAfter !== null);
  const ta = toolCounts(before.tools, floor);
  const tb = toolCounts(after.tools, floor);
  const tools = [...new Set([...ta.keys(), ...tb.keys()])]
    .map((k) => ({ name: (tb.get(k) ?? ta.get(k))!.name, before: ta.get(k)?.count ?? 0, after: tb.get(k)?.count ?? 0 }))
    .sort((x, y) => y.after - x.after || y.before - x.before);
  const pa = pointShare(before.coverage, floor);
  const pb = pointShare(after.coverage, floor);

  return {
    ...empty,
    rows,
    // Per person on average: each task's saving counts for the share of the follow-up's answers
    // that named it, so a task one department does doesn't count for everyone.
    savedPerWeek: rows.length && after.answers ? Math.round([...a].filter(([k]) => b.has(k)).reduce((n, [k, x]) => n + (x.minutes - b.get(k)!.minutes) * (b.get(k)!.answers / after.answers), 0)) : null,
    aiShare: withAi.length ? { before: withAi.reduce((n, r) => n + r.aiBefore!, 0) / withAi.length, after: withAi.reduce((n, r) => n + r.aiAfter!, 0) / withAi.length } : null,
    tools,
    toolCount: { before: ta.size, after: tb.size },
    points: pa !== null && pb !== null ? { before: pa, after: pb } : null,
    // Shown only once the follow-up has enough answers, like the challenges baseline. Never per person.
    blockers: [...new Set(after.blockers.map((t) => t.trim()).filter(Boolean))].slice(0, 6),
  };
}

/** For the latest round, or an earlier one by its token. */
export async function getComparison(token?: string): Promise<Progress | null> {
  const current = token ? await getRoundAt(token) : await getRound();
  if (!current?.round.followUp) return null;
  const supabase = await createClient();

  if (!supabase) {
    const round = token ? demoChain().find((r) => r.token === token) : memory.baconRound;
    if (!round?.previous) return null;
    const data = (r: NonNullable<typeof round.previous>): RoundData => ({
      answers: r.answers.length,
      findings: r.answers.flatMap((a) => a.cards.map((c) => ({ answer: a.key, title: c.title, minutes: c.minutesPerWeek, aiInUse: c.aiInUse ?? null }))),
      tools: r.answers.flatMap((a) => (a.tools ?? []).map((t) => ({ answer: a.key, name: t.name }))),
      coverage: r.answers.filter((a) => a.coverage).map((a) => a.coverage!),
      blockers: r.answers.flatMap((a) => (a.insights ?? []).filter((i) => i.kind === "blocker").map((i) => i.text)),
    });
    return buildProgress(data(round.previous), data(round), MIN_GROUP_SIZE);
  }

  const org = await currentMember();
  if (!org || org.role !== "admin") return null;
  const { data: round } = await supabase.from("mapping_rounds").select("id, follows_round_id").eq("org_id", org.orgId).eq("token", current.round.token).maybeSingle();
  if (!round?.follows_round_id) return null;
  const ids = [round.follows_round_id, round.id];
  const [interviews, findings, tools, insights] = await Promise.all([
    supabase.from("interviews").select("id, round_id, point_coverage").in("round_id", ids).eq("status", "completed"),
    supabase.from("interview_findings").select("task, minutes_per_week, ai_in_use, interview_id, interviews!inner(round_id)").in("interviews.round_id", ids).is("dismissed_at", null),
    supabase.from("interview_tools").select("name, interview_id, interviews!inner(round_id)").in("interviews.round_id", ids),
    supabase.from("interview_insights").select("kind, text, interviews!inner(round_id)").in("interviews.round_id", ids).eq("kind", "blocker"),
  ]);
  const roundOf = (row: { interviews: unknown }) => one(row.interviews as { round_id: string } | { round_id: string }[])?.round_id;
  const data = (id: string): RoundData => ({
    answers: (interviews.data ?? []).filter((i) => i.round_id === id).length,
    findings: (findings.data ?? []).filter((f) => roundOf(f) === id).map((f) => ({ answer: f.interview_id as string, title: f.task as string, minutes: (f.minutes_per_week as number | null) ?? 0, aiInUse: f.ai_in_use as boolean | null })),
    tools: (tools.data ?? []).filter((t) => roundOf(t) === id).map((t) => ({ answer: t.interview_id as string, name: t.name as string })),
    coverage: (interviews.data ?? []).filter((i) => i.round_id === id && i.point_coverage).map((i) => i.point_coverage as Record<string, string>),
    blockers: (insights.data ?? []).filter((x) => roundOf(x) === id).map((x) => x.text as string),
  });
  return buildProgress(data(round.follows_round_id), data(round.id), current.progress.minGroupSize);
}
