import "server-only";
import { MIN_GROUP_SIZE } from "../privacy";
import { createClient } from "../supabase/server";
import type { DemoRound } from "./demo";
import type { MappingProgress } from "./types";

export function demoProgress(round: DemoRound): MappingProgress {
  const teams = round.departments.map((d) => ({ name: d.name, people: d.people, responses: round.answers.filter((a) => a.team === d.name).length }));
  return { responses: round.answers.length, people: teams.reduce((n, t) => n + (t.people ?? 0), 0), minGroupSize: MIN_GROUP_SIZE, teams };
}

export async function dbProgress(orgId: string, roundId: string): Promise<MappingProgress> {
  const supabase = (await createClient())!;
  // Counts come from round_progress(): the raw interview rows are for admins only.
  const [{ data: org }, { data: teams }, { data: counts }] = await Promise.all([
    supabase.from("organizations").select("min_group_size").eq("id", orgId).single(),
    supabase.from("teams").select("id, name, headcount").eq("org_id", orgId).order("name"),
    supabase.rpc("round_progress", { p_round: roundId }),
  ]);
  const byTeam = new Map(((counts ?? []) as { team_id: string; responses: number }[]).map((c) => [c.team_id, c.responses]));
  const rows = (teams ?? []).map((t) => ({ name: t.name, people: t.headcount, responses: byTeam.get(t.id) ?? 0 }));
  return {
    responses: [...byTeam.values()].reduce((n, r) => n + r, 0),
    people: rows.reduce((n, t) => n + (t.people ?? 0), 0),
    minGroupSize: org?.min_group_size ?? MIN_GROUP_SIZE,
    teams: rows,
  };
}
