import "server-only";
import { unstable_cache } from "next/cache";
import { currentMember } from "../auth/member";
import { groupCards } from "../interview/agent";
import { isFix, isKind } from "../interview/purposes";
import { MIN_GROUP_SIZE } from "../privacy";
import { one } from "../supabase/relation";
import { createClient } from "../supabase/server";
import { buildBaseline, type Baseline, type ChallengeFinding, type ThemeGroup } from "./baseline";
import { ACROSS_COMPANY } from "./catalogue";
import { memory } from "./demo";
import { demoProgress } from "./progress";
import { getRound } from "./round";
import type { MappingProgress } from "./types";

// The AI lead's baseline for a challenges round. Raw answers are admin-only in the database,
// so this only works for admins; everyone else gets nothing.

export type BaselineView = { baseline: Baseline; deadline: string | null; usedExample: boolean };

export async function getBaseline(): Promise<BaselineView | null> {
  const current = await getRound();
  const supabase = await createClient();

  if (!supabase) {
    const round = memory.baconRound;
    // Demo: a challenges round with enough answers shows its own data; otherwise example data.
    if (round?.purpose === "challenges" && round.answers.length >= MIN_GROUP_SIZE) {
      const findings = round.answers.flatMap((a) =>
        a.cards.map((c) => ({ id: `${a.key}-${c.id}`, title: c.title, team: a.team, minutesPerWeek: c.minutesPerWeek, kind: c.kind ?? "task", otherTeams: c.otherTeams ?? [], fix: c.fix ?? null, idea: c.aiIdea?.text ?? null })),
      );
      return { baseline: buildBaseline(findings, demoProgress(round)), deadline: round.deadline, usedExample: false };
    }
    return { baseline: buildBaseline(EXAMPLE_FINDINGS, EXAMPLE_PROGRESS), deadline: current?.round.deadline ?? null, usedExample: true };
  }

  const org = await currentMember();
  if (!org || org.role !== "admin" || !current || current.round.purpose !== "challenges") return null;
  const { data: round } = await supabase.from("mapping_rounds").select("id").eq("org_id", org.orgId).eq("token", current.round.token).maybeSingle();
  if (!round) return null;

  const { data } = await supabase
    .from("interview_findings")
    .select("id, task, minutes_per_week, suggestion, kind, other_teams, fix, interviews!inner(round_id, teams(name))")
    .eq("interviews.round_id", round.id)
    .is("dismissed_at", null);
  const findings: ChallengeFinding[] = (data ?? []).map((f) => {
    const interview = one(f.interviews as unknown as { teams: { name: string } | null } | { teams: { name: string } | null }[]);
    return {
      id: f.id,
      title: f.task,
      team: interview?.teams?.name ?? ACROSS_COMPANY,
      minutesPerWeek: f.minutes_per_week ?? 0,
      kind: isKind(f.kind) ? f.kind : "task",
      otherTeams: Array.isArray(f.other_teams) ? f.other_teams.filter((t: unknown): t is string => typeof t === "string") : [],
      fix: isFix(f.fix) ? f.fix : null,
      idea: f.suggestion,
    };
  });

  const groups = current.progress.responses >= current.progress.minGroupSize ? await themeGroups(round.id, findings) : null;
  return { baseline: buildBaseline(findings, current.progress, groups), deadline: current.round.deadline, usedExample: false };
}

/**
 * Claude merges challenges that mean the same thing. Cached per round and set of answers for
 * an hour, so opening the page doesn't cost a call each time. Without a key: the title rule.
 */
async function themeGroups(roundId: string, findings: ChallengeFinding[]): Promise<ThemeGroup[] | null> {
  if (!process.env.ANTHROPIC_API_KEY || findings.length < 2) return null;
  const ids = findings.map((f) => f.id).sort();
  const run = unstable_cache(
    async () => {
      try {
        const groups = await groupCards(findings.map((f) => `${f.title} (${f.kind})`));
        return groups?.map((g) => ({ title: g.title, findingIds: g.cardNumbers.map((i) => findings[i]?.id).filter((id): id is string => !!id) })) ?? null;
      } catch {
        return null;
      }
    },
    ["baseline-themes", roundId, String(ids.length), ids.join(",").slice(0, 2000)],
    { revalidate: 3600 },
  );
  return run();
}

// Example data for the demo, so the page can be seen before anyone has answered.
const EXAMPLE_PROGRESS: MappingProgress = {
  responses: 34,
  people: 52,
  minGroupSize: MIN_GROUP_SIZE,
  teams: [
    { name: "Sales", people: 12, responses: 9 },
    { name: "Finance", people: 6, responses: 5 },
    { name: "Customer service", people: 14, responses: 11 },
    { name: "IT", people: 5, responses: 5 },
    { name: "Management", people: 4, responses: 2 },
    { name: "Marketing", people: 11, responses: 2 },
  ],
};

const example = (
  team: string,
  title: string,
  kind: ChallengeFinding["kind"],
  minutesPerWeek: number,
  fix: ChallengeFinding["fix"],
  otherTeams: string[] = [],
  idea: string | null = null,
): Omit<ChallengeFinding, "id"> => ({ team, title, kind, minutesPerWeek, fix, otherTeams, idea });

const EXAMPLE_FINDINGS: ChallengeFinding[] = [
  ...Array.from({ length: 6 }, () => example("Sales", "Orders wait for credit approval", "coordination", 90, "process", ["Finance"])),
  ...Array.from({ length: 3 }, () => example("Finance", "Orders wait for credit approval", "coordination", 60, "process", ["Sales"])),
  ...Array.from({ length: 5 }, () => example("Sales", "Call notes typed into the CRM", "task", 150, "ai", [], "Calls are summarised into the CRM; the seller checks the summary.")),
  ...Array.from({ length: 7 }, () => example("Customer service", "Same questions answered by hand", "task", 240, "ai", [], "Draft replies from the answer bank, ready to edit and send.")),
  ...Array.from({ length: 4 }, () => example("Customer service", "Product changes heard from customers first", "coordination", 45, "process", ["Sales", "IT"])),
  ...Array.from({ length: 4 }, () => example("Finance", "Invoices keyed in twice", "process", 180, "automation", [], "Invoice fields go straight from the PDF into the ledger.")),
  ...Array.from({ length: 3 }, () => example("IT", "Access requests by email", "process", 120, "automation", ["Management"], "Requests come through one form and are approved in one place.")),
  ...Array.from({ length: 2 }, () => example("IT", "Unclear who owns new tools", "coordination", 60, "process", ["Management"])),
  ...Array.from({ length: 2 }, () => example("Management", "Status meetings that could be an update", "coordination", 90, "process", ["Sales", "Marketing"])),
  ...Array.from({ length: 2 }, () => example("Marketing", "Hard to find the latest price list", "coordination", 40, "process", ["Sales"])),
].map((f, i) => ({ ...f, id: `example-${i}` }));
