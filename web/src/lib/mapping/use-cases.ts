import { becomesUseCase, purposeOr } from "../interview/purposes";
import "server-only";
import { cache } from "react";
import { currentMember } from "../auth/member";
import { getUseCases } from "../data";
import { libraryById } from "../library";
import { one } from "../supabase/relation";
import { createClient } from "../supabase/server";
import type { UseCase, UseCaseStatus } from "../types";
import type { Brief, SectionId } from "../use-case-brief";
import { ACROSS_COMPANY, groupByTitle, visibleCatalogue, type FindingGroup } from "./catalogue";
import { memory } from "./demo";
import { groupNewFindings } from "./grouping";
import { dbProgress, demoProgress } from "./progress";
import { seedCatalogue } from "./seed";
import type { MappingProgress } from "./types";

/** The catalogue as it may be shown right now, with the ideas people added merged in. */
// Cached per request: the layout and the page both ask.
export const getCatalogue = cache(loadCatalogue);

async function loadCatalogue(): Promise<{ useCases: UseCase[]; progress: MappingProgress | null }> {
  const supabase = await createClient();
  if (!supabase) {
    const base = await getUseCases();
    const round = memory.baconRound;
    if (!round) return { useCases: base, progress: null };
    const progress = demoProgress(round);
    const typed = round.answers.flatMap((a) => a.cards.filter((c) => !c.libraryId && becomesUseCase(round.purpose, c.fix)).map((c, i) => ({ id: `${a.team}-${i}-${c.id}`, task: c.title, team: a.team, minutesPerWeek: c.minutesPerWeek, suggestion: c.aiIdea?.text ?? null })));
    const today = new Date().toISOString().slice(0, 10);
    const ideas = [...round.ideas, ...groupByTitle(typed).map((g, i) => groupToIdea(g, `typed-${i}`, today, progress))];
    return { useCases: [...base, ...visibleCatalogue(ideas, progress)], progress };
  }

  const org = await currentMember();
  if (!org) return { useCases: [], progress: null };
  const { data: round } = await supabase
    .from("mapping_rounds")
    // All columns, so a database without the purpose column yet still reads as an AI round.
    .select("*")
    .eq("org_id", org.orgId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (round && org.role === "admin") {
    await groupNewFindings(org.orgId, { id: round.id, grouped_at: round.grouped_at, purpose: purposeOr(round.purpose) });
    // A round started before the suggestions could be saved gets them now.
    const { count } = await supabase.from("use_cases").select("id", { count: "exact", head: true }).eq("org_id", org.orgId);
    if (!count) {
      const { data: teams } = await supabase.from("teams").select("name, headcount").eq("org_id", org.orgId);
      await seedCatalogue(org.orgId, { departments: (teams ?? []).map((t) => ({ name: t.name, people: t.headcount })), industry: round.industry });
    }
  }

  // Three independent reads, so they run together. Who wants to help test what is only
  // answered for admins.
  const [{ data }, progress, { data: rows }] = await Promise.all([
    supabase
      .from("use_cases")
      .select("id, title, description, est_hours_per_year, mentions, status, origin, created_at, risk_class, library_id, brief_written_at, teams(name), members!use_cases_owner_member_id_fkey(display_name)")
      .eq("org_id", org.orgId)
      .order("mentions", { ascending: false }),
    round ? dbProgress(org.orgId, round.id) : Promise.resolve(null),
    org.role === "admin" ? supabase.rpc("use_case_volunteers") : Promise.resolve({ data: [] }),
  ]);
  const volunteers = new Map<string, { name: string; team: string | null }[]>();
  for (const v of (rows ?? []) as { use_case_id: string; contact: string; team: string | null }[]) {
    volunteers.set(v.use_case_id, [...(volunteers.get(v.use_case_id) ?? []), { name: v.contact, team: v.team }]);
  }
  const ideas: UseCase[] = (data ?? []).map((u) => {
    const name = one(u.teams as { name?: string } | { name?: string }[] | null)?.name ?? ACROSS_COMPANY;
    const owner = one(u.members as { display_name?: string } | { display_name?: string }[] | null);
    return {
      id: u.id,
      title: u.title,
      description: u.description ?? "",
      team: name,
      estHoursPerYear: u.est_hours_per_year,
      mentions: u.mentions,
      interviewsInTeam: progress?.teams.find((t) => t.name === name)?.responses ?? 0,
      status: u.status as UseCaseStatus,
      ownerName: owner?.display_name ?? null,
      createdAt: u.created_at.slice(0, 10),
      origin: u.origin as UseCase["origin"],
      riskClass: u.risk_class,
      ...(u.library_id && libraryById(u.library_id)?.riskNote ? { riskNote: libraryById(u.library_id)!.riskNote } : {}),
      ...(volunteers.has(u.id) ? { volunteers: volunteers.get(u.id) } : {}),
      hasBrief: !!u.brief_written_at,
    };
  });
  return { useCases: progress ? visibleCatalogue(ideas, progress) : ideas, progress };
}

const groupToIdea = (g: FindingGroup, id: string, createdAt: string, progress: MappingProgress): UseCase => ({
  id,
  title: g.title,
  description: g.description,
  team: g.team,
  estHoursPerYear: g.hoursPerYear,
  mentions: g.findingIds.length,
  interviewsInTeam: progress.teams.find((t) => t.name === g.team)?.responses ?? 0,
  status: "new",
  ownerName: null,
  createdAt,
  origin: "typed",
});

/* One use case, for its own page ---------------------------------------------- */

export type PilotPlan = { start: string | null; evaluate: string | null; successMetric: string | null; testers: string | null; ownerId: string };

export type UseCaseDetail = {
  useCase: UseCase;
  brief: { brief: Brief; confirmed: SectionId[] } | null;
  // What the brief is written from: the cards, never who said them.
  findings: { task: string; minutesPerWeek: number; idea: string | null }[];
  teamHeadcount: number | null;
  answersInTeam: number;
  pilot: PilotPlan | null;
};

/** A real organisation's use case with its brief, evidence and pilot. Null if it isn't theirs. */
// Cached per request: the layout and the page both ask.
export const getUseCaseDetail = cache(loadUseCaseDetail);

async function loadUseCaseDetail(id: string): Promise<UseCaseDetail | null> {
  const supabase = await createClient();
  const org = await currentMember();
  if (!supabase || !org) return null;
  const { data: u } = await supabase
    .from("use_cases")
    .select("id, title, description, est_hours_per_year, mentions, status, origin, created_at, risk_class, brief, brief_confirmed, team_id, teams(name, headcount), members!use_cases_owner_member_id_fkey(display_name)")
    .eq("org_id", org.orgId)
    .eq("id", id)
    .maybeSingle();
  if (!u) return null;

  const [{ data: findings }, { data: pilots }, { data: round }, { data: vols }] = await Promise.all([
    supabase.from("interview_findings").select("task, minutes_per_week, suggestion").eq("use_case_id", id).is("dismissed_at", null),
    supabase.from("pilots").select("start_at, evaluate_at, success_metric, testers, owner_member_id").eq("use_case_id", id).order("created_at", { ascending: false }).limit(1),
    supabase.from("mapping_rounds").select("id").eq("org_id", org.orgId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    org.role === "admin" ? supabase.rpc("use_case_volunteers") : Promise.resolve({ data: [] }),
  ]);
  const team = one(u.teams as { name?: string; headcount?: number | null } | { name?: string; headcount?: number | null }[] | null);
  const owner = one(u.members as { display_name?: string } | { display_name?: string }[] | null);
  const teamName = team?.name ?? ACROSS_COMPANY;
  const progress = round ? await dbProgress(org.orgId, round.id) : null;
  const answersInTeam = progress?.teams.find((t) => t.name === teamName)?.responses ?? 0;
  const volunteers = ((vols ?? []) as { use_case_id: string; contact: string; team: string | null }[])
    .filter((v) => v.use_case_id === id)
    .map((v) => ({ name: v.contact, team: v.team }));
  const pilot = pilots?.[0];

  const base: UseCase = {
    id: u.id,
    title: u.title,
    description: u.description ?? "",
    team: teamName,
    estHoursPerYear: u.est_hours_per_year,
    mentions: u.mentions,
    interviewsInTeam: answersInTeam,
    status: u.status as UseCaseStatus,
    ownerName: owner?.display_name ?? null,
    createdAt: u.created_at.slice(0, 10),
    origin: u.origin as UseCase["origin"],
    riskClass: u.risk_class,
    ...(volunteers.length ? { volunteers } : {}),
  };
  // Same rule as the catalogue: opening a use case by its id must not show more than the
  // list does. Hidden until enough people have answered; a small department's name and its
  // raw answers stay hidden, so nobody can be singled out.
  const [useCase] = progress ? visibleCatalogue([base], progress) : [base];
  if (!useCase) return null;
  const masked = useCase.team !== base.team;

  return {
    useCase,
    brief: u.brief ? { brief: u.brief as Brief, confirmed: (u.brief_confirmed ?? []) as SectionId[] } : null,
    findings: masked ? [] : (findings ?? []).map((f) => ({ task: f.task, minutesPerWeek: f.minutes_per_week ?? 0, idea: f.suggestion })),
    teamHeadcount: masked ? null : (team?.headcount ?? null),
    answersInTeam,
    pilot: pilot
      ? { start: pilot.start_at, evaluate: pilot.evaluate_at, successMetric: pilot.success_metric, testers: pilot.testers, ownerId: pilot.owner_member_id }
      : null,
  };
}
