import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { getAccount } from "../account";
import { currentMember } from "../auth/member";
import { siteUrl } from "../auth/session";
import { getOrganization, getTeams } from "../data";
import { getProfile, type Stage } from "../interview/profiles";
import { questionFor } from "../interview/purposes";
import { MIN_GROUP_SIZE } from "../privacy";
import { derivedKey } from "../signed";
import { createClient } from "../supabase/server";
import { parseConfig, type ProgrammeConfig } from "./config";
import { programmeNumbers } from "./progress";
import { eligible } from "./steps";
import { asPulseRow, demoPulseRows, pulseWeeks, weekOf, type PulseRow } from "./pulse";
import type { CardRow, NewCompany, NewProgramme, Participant, ProgrammeDetail, ProgrammeSummary, PublicProgramme, ToolRow } from "./types";

// Programmes (Danish: indsats) in the database behind row-level security, or in memory without Supabase,
// so the whole flow can be tried on demo data. The rules live in the database; this file only
// reads and writes through them.

type ConvStage = Stage;
const today = () => new Date().toISOString().slice(0, 10);
const hash = (key: string) => createHash("sha256").update(key).digest("hex");
const statusFor = (startsOn: string, endsOn: string) => (today() > endsOn ? "ended" : "running");

/* Demo store ------------------------------------------------------------------------------- */

type DemoParticipant = Omit<Participant, "links" | "openStage" | "inviteUrl"> & {
  keys: { team: string | null; key: string }[];
  openStage: { stage: ConvStage; token: string } | null;
  cards: CardRow[];
  tools: ToolRow[];
};
type DemoProgramme = Omit<ProgrammeDetail, "participantList" | "unitNames" | "numbers" | "cards" | "tools" | "pulse" | "minGroupSize" | "role" | "participants" | "shareUrl"> & {
  people: DemoParticipant[];
  // Raw pulse answers; summed like programme_pulse_rows when read.
  pulseAnswers: { unit: string; period: string; answers: Record<string, unknown> }[];
  shareKey?: string | null;
};

const memory = globalThis as unknown as { baconProgrammes?: DemoProgramme[] };

function demoStore(): DemoProgramme[] {
  // A dev server keeps memory across code changes; a demo from an older shape starts over.
  if (!memory.baconProgrammes || memory.baconProgrammes.some((p) => !Array.isArray(p.pulseAnswers) || p.people.some((x) => !Array.isArray(x.tools)))) memory.baconProgrammes = [exampleProgramme()];
  return memory.baconProgrammes;
}

/** A cluster with four companies after their baseline, so the overview can be seen without data. */
function exampleProgramme(): DemoProgramme {
  const profile = getProfile("tools-and-tasks")!;
  const startsOn = addDays(today(), -30);
  const config: ProgrammeConfig = { ...parseConfig({ profile: { id: profile.id, version: profile.version }, followupAfterWeeks: [13, 26] })!, context: "Tourism SMEs. Goal: know where each company stands with AI, and pick the tasks worth solving first." };
  type Tool = [name: string, usedFor: string, users: number, value: string, minutes: number];
  type Task = [title: string, minutes: number, savedHours: number];
  const companies: { name: string; cohort: string; track: string; consent: Participant["consent"]; tools: Tool[]; tasks: Task[] }[] = [
    {
      name: "Fjordhotel", cohort: "Gæsteservice", track: "beginner", consent: "given",
      tools: [["ChatGPT", "Svar på gæstemails og tekster til hjemmesiden", 4, "Hurtigere svar, færre stavefejl", 120], ["Microsoft Copilot", "Referater af personalemøder", 2, "Sparer noter, men bruges sjældent", 30]],
      tasks: [["Svar på gæstemails", 300, 2.5], ["Vagtplan hver uge", 180, 1], ["Opdatere priser på bookingsider", 120, 0.5]],
    },
    {
      name: "Strand Camping", cohort: "Gæsteservice", track: "beginner", consent: "given",
      tools: [["ChatGPT", "Svar på anmeldelser", 1, "Godt udgangspunkt, skal rettes til", 45]],
      tasks: [["Svar på anmeldelser", 120, 1], ["Faktura til sæsongæster", 240, 1.5]],
    },
    {
      name: "Havnens Café", cohort: "Markedsføring", track: "advanced", consent: "given",
      tools: [["ChatGPT", "Opslag til sociale medier", 2, "Ugens opslag er klar på en halv time", 90], ["Canva AI", "Billeder og plakater", 2, "Pænere materialer uden designer", 60], ["Gemini", "Menutekster på engelsk og tysk", 1, "Oversættelser på minutter", 30]],
      tasks: [["Ugens opslag på sociale medier", 150, 1.5], ["Bestilling af varer", 120, 0.5]],
    },
    {
      name: "Øens Cykeludlejning", cohort: "Markedsføring", track: "beginner", consent: "pending",
      tools: [],
      tasks: [],
    },
  ];
  const people: DemoParticipant[] = companies.map((c, i) => {
    const orgId = `demo-org-${i + 1}`;
    return {
      orgId,
      name: c.name,
      cohort: c.cohort,
      track: c.track,
      consent: c.consent,
      // The one still waiting has an invitation that has run out, so renewing can be tried.
      invite: c.consent === "pending" ? { expiresAt: `${addDays(today(), -2)}T00:00:00Z`, used: false, email: "kontakt@example.com" } : null,
      contactName: null,
      contactEmail: c.consent === "pending" ? "kontakt@example.com" : null,
      baselineDone: c.tasks.length > 0,
      keys: [{ team: null, key: `demo${i + 1}` }],
      openStage: null,
      cards: c.tasks.map(([title, minutes, saved]) => ({ unit: orgId, stage: "baseline", title, minutesPerWeek: minutes, hoursSavedPerWeek: saved, isFocus: false, interviews: 1 })),
      tools: c.tools.map(([name, usedFor, users, value, minutes]) => ({ unit: orgId, stage: "baseline", name, usedFor: [usedFor], users, value: [value], minutesSavedPerWeek: minutes, interviews: 1 })),
    };
  });
  // Four weeks of pulse: the hotel and the café move, the camping site stalls.
  const weeks = pulseWeeks(startsOn, addDays(today(), 90), today()).slice(-4);
  const plan: [unit: string, tools: string[][], minutes: number[], progress: number[], learned: string[]][] = [
    ["demo-org-1", [["ChatGPT"], ["ChatGPT", "Microsoft Copilot"], ["ChatGPT", "Microsoft Copilot"], ["ChatGPT", "Microsoft Copilot", "Gemini"]], [60, 90, 150, 180], [2, 3, 3, 4], ["Gæstemails går hurtigere med en fast skabelon", "Copilot kan lave referat af personalemødet", "Vi deler de bedste prompts i en fælles mappe", "Gemini oversætter svar til tyske gæster"]],
    ["demo-org-2", [["ChatGPT"], ["ChatGPT"], [], ["ChatGPT"]], [30, 30, 0, 15], [2, 2, 2, 2], ["Svar på anmeldelser skal stadig rettes meget til", "", "Ingen tid i højsæsonen", "Vi prøver igen efter sæsonen"]],
    ["demo-org-3", [["ChatGPT", "Canva AI"], ["ChatGPT", "Canva AI", "Gemini"], ["ChatGPT", "Canva AI", "Gemini"], ["ChatGPT", "Canva AI", "Gemini"]], [90, 120, 120, 150], [3, 3, 4, 4], ["Ugens opslag på en halv time", "Menukortet på tre sprog på ti minutter", "Canva laver plakater i vores farver", "Vi bruger AI til at bestille varer efter vejret"]],
  ];
  const pulseAnswers = plan.flatMap(([unit, tools, minutes, progress, learned]) =>
    weeks.map((period, i) => ({ unit, period, answers: { pulse: 1, tools: tools[i], minutes: minutes[i], progress: progress[i], ...(learned[i] ? { learned: learned[i] } : {}) } })),
  );
  return {
    pulseAnswers,
    id: "demo-programme",
    name: "AI-adoption i turismen",
    scope: "cluster",
    respondentMode: "ambassador",
    startsOn,
    endsOn: addDays(today(), 90),
    status: "running",
    locale: "da",
    config,
    example: true,
    people,
  };
}

function addDays(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/* Reading ---------------------------------------------------------------------------------- */

export async function listProgrammes(): Promise<ProgrammeSummary[]> {
  const supabase = await createClient();
  if (!supabase) {
    return demoStore().map((p) => ({ id: p.id, name: p.name, scope: p.scope, respondentMode: p.respondentMode, startsOn: p.startsOn, endsOn: p.endsOn, status: p.status, participants: p.people.length, role: "owner" }));
  }
  const member = await currentMember();
  if (!member) return [];
  const { data } = await member.supabase
    .from("programmes")
    .select("id, name, scope, respondent_mode, starts_on, ends_on, status, owner_org_id, programme_orgs(count)")
    .order("starts_on", { ascending: false });
  return (data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    scope: p.scope,
    respondentMode: p.respondent_mode,
    startsOn: p.starts_on,
    endsOn: p.ends_on,
    status: p.status,
    participants: (p.programme_orgs as unknown as { count: number }[])?.[0]?.count ?? 0,
    role: p.owner_org_id === member.orgId ? "owner" : "participant",
  }));
}

/** Consent requests for the signed-in organisation: clusters it is part of. */
export async function myParticipations(): Promise<{ programmeId: string; programme: string; consent: Participant["consent"] }[]> {
  const member = await currentMember();
  if (!member) return [];
  const { data } = await member.supabase.from("programme_orgs").select("programme_id, consent_at, revoked_at, programmes(name, owner_org_id)").eq("org_id", member.orgId);
  return (data ?? [])
    .map((r) => ({ r, p: r.programmes as unknown as { name: string; owner_org_id: string } | null }))
    .filter(({ p }) => p && p.owner_org_id !== member.orgId)
    .map(({ r, p }) => ({ programmeId: r.programme_id, programme: p!.name, consent: r.revoked_at ? "withdrawn" : r.consent_at ? "given" : "pending" }));
}

const inviteGone = (i: Participant["invite"]) => !!i && (i.used || (i.expiresAt !== null && Date.parse(i.expiresAt) <= Date.now()));
const in30Days = () => new Date(Date.now() + 30 * 86_400_000).toISOString();
const consentOf = (r: { consent_at: string | null; revoked_at: string | null }): Participant["consent"] => (r.revoked_at ? "withdrawn" : r.consent_at ? "given" : "pending");

export async function getProgramme(id: string): Promise<ProgrammeDetail | null> {
  const supabase = await createClient();
  const base = await siteUrl();
  if (!supabase) {
    const p = demoStore().find((x) => x.id === id);
    if (!p) return null;
    const participantList: Participant[] = p.people.map(({ keys, openStage, ...person }) => ({
      orgId: person.orgId,
      name: person.name,
      cohort: person.cohort,
      track: person.track,
      consent: person.consent,
      contactName: person.contactName,
      contactEmail: person.contactEmail,
      baselineDone: person.baselineDone,
      inviteUrl: p.scope === "cluster" && person.consent === "pending" && !inviteGone(person.invite) ? `${base}/invite/demo` : null,
      invite: person.invite ?? null,
      links: keys.map((k) => ({ team: k.team, url: `${base}/p/${k.key}` })),
      openStage: openStage ? { stage: openStage.stage, url: `${base}/i/${openStage.token}/interview` } : null,
    }));
    const detail = assemble(p, participantList, p.people.flatMap((x) => x.cards), p.people.flatMap((x) => x.tools), demoPulseRows(p.pulseAnswers, p.respondentMode, MIN_GROUP_SIZE), MIN_GROUP_SIZE, "owner");
    return { ...detail, shareUrl: p.shareKey ? `${base}/share/programme/${p.shareKey}` : null };
  }

  const member = await currentMember();
  if (!member) return null;
  const { data: row } = await member.supabase.from("programmes").select("*").eq("id", id).maybeSingle();
  if (!row) return null;
  const config = parseConfig(row.config);
  if (!config) return null;
  const role = row.owner_org_id === member.orgId ? "owner" : "participant";

  const [{ data: orgs }, { data: links }, { data: stages }, { data: tools }, { data: cards }, { data: org }, { data: teams }, { data: pulse }, { data: invites }] = await Promise.all([
    member.supabase.from("programme_orgs").select("*").eq("programme_id", id).order("name"),
    member.supabase.from("programme_links").select("id, org_id, team_id, kind").eq("programme_id", id),
    member.supabase.rpc("programme_stages", { p_programme: id }),
    member.supabase.rpc("programme_tools", { p_programme: id }),
    member.supabase.rpc("programme_cards", { p_programme: id }),
    member.supabase.from("organizations").select("min_group_size").eq("id", row.owner_org_id).maybeSingle(),
    member.supabase.from("teams").select("id, name").eq("org_id", row.owner_org_id),
    member.supabase.rpc("programme_pulse", { p_programme: id }),
    // A database without 20261129000000_programme_invites.sql answers with an error: then it isn't known.
    member.supabase.rpc("programme_invites", { p_programme: id }),
  ]);
  const inviteOf = new Map(((invites ?? []) as { org_id: string; expires_at: string | null; used: boolean; email?: string | null }[]).map((i) => [i.org_id, { expiresAt: i.expires_at, used: i.used, email: i.email ?? null }]));
  const teamName = new Map((teams ?? []).map((t) => [t.id as string, t.name as string]));
  const employees = row.respondent_mode === "employees";

  const stageRows = (stages ?? []) as { org_id: string; stage: ConvStage; token: string; open: boolean; created_at: string }[];
  const participantList: Participant[] = (orgs ?? []).map((o) => {
    const open = stageRows.filter((s) => s.org_id === o.org_id && s.open).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    const consent = o.org_id === row.owner_org_id ? "given" : consentOf(o);
    return {
      orgId: o.org_id,
      name: o.name,
      cohort: o.cohort,
      track: o.track,
      consent,
      contactName: o.contact_name,
      contactEmail: o.contact_email,
      // A link that no longer works is not shown: it would only be sent in vain.
      inviteUrl: row.scope === "cluster" && consent === "pending" && o.invite_token && !inviteGone(inviteOf.get(o.org_id)) ? `${base}/invite/${o.invite_token}` : null,
      invite: inviteOf.get(o.org_id) ?? null,
      links: (links ?? [])
        .filter((l) => l.org_id === o.org_id)
        .map((l) => ({ team: l.team_id ? teamName.get(l.team_id) ?? null : null, url: `${base}/p/${derivedKey(`programme-link:${l.id}`) ?? ""}` })),
      openStage: open ? { stage: open.stage, url: `${base}/i/${open.token}${employees ? "" : "/interview"}` } : null,
      baselineDone: ((cards ?? []) as { org_id: string; stage: string }[]).some((c) => c.org_id === o.org_id && c.stage === "baseline"),
    };
  });

  const cardRows: CardRow[] = ((cards ?? []) as { org_id: string; stage: ConvStage; title: string; minutes_per_week: number; hours_saved_per_week: number; is_focus: boolean; interviews: number }[]).map((c) => ({
    unit: c.org_id,
    stage: c.stage,
    title: c.title,
    minutesPerWeek: c.minutes_per_week,
    hoursSavedPerWeek: Number(c.hours_saved_per_week),
    isFocus: c.is_focus,
    interviews: c.interviews,
  }));
  const toolRows: ToolRow[] = ((tools ?? []) as { org_id: string; stage: ConvStage; name: string; used_for: string[] | null; users: number | null; value: string[] | null; minutes_saved_per_week: number; interviews: number }[]).map((t) => ({
    unit: t.org_id,
    stage: t.stage,
    name: t.name,
    usedFor: t.used_for ?? [],
    users: t.users,
    value: t.value ?? [],
    minutesSavedPerWeek: t.minutes_saved_per_week,
    interviews: t.interviews,
  }));

  const detail = {
    id: row.id,
    name: row.name,
    scope: row.scope,
    respondentMode: row.respondent_mode,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    status: row.status,
    locale: row.locale,
    config,
    example: false,
  } as const;
  const shareKey = row.share_id ? derivedKey(`programme-share:${row.share_id}`) : null;
  const pulseRows = ((pulse ?? []) as Parameters<typeof asPulseRow>[0][]).flatMap((r) => asPulseRow(r) ?? []);
  return { ...assemble(detail, participantList, cardRows, toolRows, pulseRows, Math.max(MIN_GROUP_SIZE, org?.min_group_size ?? MIN_GROUP_SIZE), role), shareUrl: shareKey ? `${base}/share/programme/${shareKey}` : null };
}

function assemble(
  p: Pick<DemoProgramme, "id" | "name" | "scope" | "respondentMode" | "startsOn" | "endsOn" | "status" | "locale" | "config" | "example">,
  participantList: Participant[],
  cards: CardRow[],
  tools: ToolRow[],
  pulse: PulseRow[],
  minGroupSize: number,
  role: ProgrammeSummary["role"],
): Omit<ProgrammeDetail, "shareUrl"> {
  const employees = p.respondentMode === "employees";
  // The owner sees a company's numbers only with its consent; its own always. In employees mode
  // only what enough people named leaves the database; the demo filters the same way here.
  const visible = new Set(participantList.filter((x) => x.consent === "given").map((x) => x.orgId));
  const shownCards = cards.filter((c) => visible.has(c.unit) && (!employees || c.interviews >= minGroupSize));
  const shownTools = tools.filter((t) => visible.has(t.unit) && (!employees || t.interviews >= minGroupSize));
  const units = participantList.filter((x) => visible.has(x.orgId)).map((x) => x.orgId);
  const shownPulse = pulse.filter((w) => visible.has(w.unit));
  return {
    ...p,
    participants: participantList.length,
    role,
    participantList,
    unitNames: Object.fromEntries(participantList.map((x) => [x.orgId, x.name])),
    numbers: programmeNumbers({ units, cards: shownCards, tools: shownTools, pulse: shownPulse, weeks: pulseWeeks(p.startsOn, p.endsOn, today()) }),
    cards: shownCards,
    tools: shownTools,
    pulse: shownPulse,
    minGroupSize,
  };
}

/* Writing ---------------------------------------------------------------------------------- */

export async function createProgramme(input: NewProgramme): Promise<string | null> {
  const status = statusFor(input.startsOn, input.endsOn);
  const supabase = await createClient();
  if (!supabase) {
    const [org, teams] = await Promise.all([getOrganization(), getTeams()]);
    const id = `demo-${randomUUID().slice(0, 8)}`;
    const people: DemoParticipant[] =
      input.scope === "single"
        ? [
            {
              orgId: "demo-own",
              name: org.name,
              cohort: null,
              track: null,
              consent: "given",
              contactName: null,
              contactEmail: null,
              baselineDone: false,
              keys: input.respondentMode === "employees" ? teams.map((t) => ({ team: t, key: randomUUID().replaceAll("-", "") })) : [{ team: null, key: randomUUID().replaceAll("-", "") }],
              openStage: null,
              cards: [],
              tools: [],
            },
          ]
        : [];
    demoStore().unshift({ id, ...input, status, locale: "da", example: false, people, pulseAnswers: [] });
    return id;
  }

  const member = await currentMember();
  if (member?.role !== "admin") return null;
  const account = await getAccount();
  const { data, error } = await member.supabase
    .from("programmes")
    .insert({ owner_org_id: member.orgId, name: input.name, scope: input.scope, respondent_mode: input.respondentMode, starts_on: input.startsOn, ends_on: input.endsOn, config: input.config, status, locale: account?.org.locale ?? "da" })
    .select("id")
    .single();
  if (error || !data) return null;
  if (input.scope === "single") {
    const { error: e1 } = await member.supabase.from("programme_orgs").insert({ programme_id: data.id, org_id: member.orgId, name: account?.org.name ?? "-", consent_at: new Date().toISOString() });
    if (e1) return null;
    const { data: teams } = await member.supabase.from("teams").select("id").eq("org_id", member.orgId);
    const rows = input.respondentMode === "employees" ? (teams ?? []).map((t) => ({ team_id: t.id as string | null, kind: "team" })) : [{ team_id: null, kind: "ambassador" }];
    if (!(await addLinks(member.supabase, data.id, member.orgId, rows))) return null;
  }
  return data.id;
}

type Db = NonNullable<Awaited<ReturnType<typeof createClient>>>;

/** Links are stored as hashes; the key is derived from the link's id so it can be shown again. */
async function addLinks(db: Db, programmeId: string, orgId: string, rows: { team_id: string | null; kind: string }[]) {
  for (const r of rows) {
    const id = randomUUID();
    const key = derivedKey(`programme-link:${id}`);
    if (!key) return false;
    const { error } = await db.from("programme_links").insert({ id, programme_id: programmeId, org_id: orgId, team_id: r.team_id, kind: r.kind, key_hash: hash(key) });
    if (error) return false;
  }
  return true;
}

/** "ownEmail": the contact is someone who runs the programme, who may not hold a company's invitation. */
export type AddResult = "ok" | "ownEmail" | "failed";
const refusal = (error: { message?: string } | null): Exclude<AddResult, "ok"> => (error?.message?.includes("own email") ? "ownEmail" : "failed");

export async function addCompany(programmeId: string, company: NewCompany, teamName: string): Promise<AddResult> {
  const supabase = await createClient();
  if (!supabase) {
    const p = demoStore().find((x) => x.id === programmeId);
    if (!p || p.scope !== "cluster") return "failed";
    const orgId = `demo-org-${randomUUID().slice(0, 8)}`;
    p.people.push({ orgId, name: company.name, cohort: company.cohort || null, track: company.track || null, consent: "pending", invite: { expiresAt: in30Days(), used: false, email: company.contactEmail }, contactName: company.contactName || null, contactEmail: company.contactEmail || null, baselineDone: false, keys: [{ team: null, key: randomUUID().replaceAll("-", "") }], openStage: null, cards: [], tools: [] });
    return "ok";
  }
  const member = await currentMember();
  if (member?.role !== "admin") return "failed";
  const { data, error } = await member.supabase.rpc("programme_add_company", {
    p_programme: programmeId,
    p_name: company.name,
    p_team: teamName,
    p_contact_name: company.contactName,
    p_contact_email: company.contactEmail,
    p_cohort: company.cohort,
    p_track: company.track,
  });
  if (error || !data) return refusal(error);
  return (await addLinks(member.supabase, programmeId, (data as { orgId: string }).orgId, [{ team_id: null, kind: "ambassador" }])) ? "ok" : "failed";
}

/**
 * Opens a conversation for the companies named, or for everyone who is missing it. Never for a
 * company that has finished it or has it open: opening closes what is open and starts over. One
 * company that fails doesn't stop the rest.
 */
export async function openStage(programmeId: string, stage: ConvStage, orgIds?: string[]): Promise<{ opened: number; failed: number } | null> {
  const detail = await getProgramme(programmeId);
  if (!detail || detail.role !== "owner") return null;
  const wanted = orgIds ? new Set(orgIds) : null;
  const targets = eligible(detail, stage).filter((id) => !wanted || wanted.has(id));
  const supabase = await createClient();
  if (!supabase) {
    const p = demoStore().find((x) => x.id === programmeId);
    if (!p) return null;
    for (const x of p.people) if (targets.includes(x.orgId)) x.openStage = { stage, token: "preview" };
    return { opened: targets.length, failed: 0 };
  }
  const member = await currentMember();
  if (member?.role !== "admin") return null;
  const { data: row } = await member.supabase.from("programmes").select("config, ends_on, locale").eq("id", programmeId).maybeSingle();
  const config = parseConfig(row?.config);
  const profile = config && getProfile(config.profile.id, config.profile.version);
  if (!row || !config || !profile) return null;
  const question = config.question ?? questionFor(profile.purpose, row.locale);
  // A conversation opened late in the programme, or after it, still gets time to be answered.
  const soonest = addDays(today(), 21);
  const deadline = row.ends_on > soonest ? row.ends_on : soonest;
  let opened = 0;
  let failed = 0;
  // A few at a time: thirty companies shouldn't take a minute, or arrive all at once.
  for (let i = 0; i < targets.length; i += 5) {
    const results = await Promise.all(
      targets.slice(i, i + 5).map((org) => member.supabase.rpc("programme_open_stage", { p_programme: programmeId, p_org: org, p_stage: stage, p_purpose: profile.purpose, p_question: question, p_deadline: deadline })),
    );
    for (const r of results) {
      if (r.error) failed++;
      else opened++;
    }
  }
  return { opened, failed };
}

/**
 * Gives the companies another 30 days on the same link. The database skips a company once
 * anyone has taken its organisation over. Returns how many it did.
 */
export async function renewInvites(programmeId: string, orgIds: string[]): Promise<number | null> {
  const supabase = await createClient();
  if (!supabase) {
    const p = demoStore().find((x) => x.id === programmeId);
    if (!p || p.scope !== "cluster") return null;
    const targets = p.people.filter((x) => orgIds.includes(x.orgId) && x.consent === "pending" && !x.invite?.used);
    for (const x of targets) x.invite = { expiresAt: in30Days(), used: false, email: x.invite?.email ?? x.contactEmail };
    return targets.length;
  }
  const member = await currentMember();
  if (member?.role !== "admin") return null;
  const { data, error } = await member.supabase.rpc("programme_renew_invites", { p_programme: programmeId, p_orgs: orgIds });
  return error ? null : ((data ?? []) as unknown[]).length;
}

/**
 * Corrects who a company's invitation is for, and makes a new one for them; the old link stops.
 * "taken" when the company runs its own organisation and invites its own people.
 */
export async function setContact(programmeId: string, orgId: string, name: string, email: string): Promise<AddResult | "taken"> {
  const supabase = await createClient();
  if (!supabase) {
    const x = demoStore().find((p) => p.id === programmeId)?.people.find((p) => p.orgId === orgId);
    if (!x || x.consent !== "pending" || x.invite?.used) return "taken";
    Object.assign(x, { contactName: name || null, contactEmail: email, invite: { expiresAt: in30Days(), used: false, email } });
    return "ok";
  }
  const member = await currentMember();
  if (member?.role !== "admin") return "failed";
  const { data, error } = await member.supabase.rpc("programme_set_contact", { p_programme: programmeId, p_org: orgId, p_name: name, p_email: email });
  return error ? refusal(error) : data === true ? "ok" : "taken";
}

/** The names already in a programme, so an import never adds a company twice. */
export async function companyNames(programmeId: string): Promise<string[] | null> {
  const supabase = await createClient();
  if (!supabase) return demoStore().find((x) => x.id === programmeId)?.people.map((x) => x.name) ?? null;
  const member = await currentMember();
  if (member?.role !== "admin") return null;
  const { data, error } = await member.supabase.from("programme_orgs").select("name").eq("programme_id", programmeId);
  return error ? null : (data ?? []).map((o) => o.name as string);
}

export async function setConsent(programmeId: string, give: boolean): Promise<boolean> {
  const member = await currentMember();
  if (member?.role !== "admin") return false;
  const { error } = await member.supabase.rpc("programme_consent", { p_programme: programmeId, p_give: give });
  return !error;
}

/* The respondent's side (no login) --------------------------------------------------------- */

export async function getPublicProgramme(key: string): Promise<PublicProgramme | null> {
  if (!/^[A-Za-z0-9_-]{4,64}$/.test(key)) return null;
  const supabase = await createClient();
  const week = (startsOn: string, endsOn: string, running: boolean) => (running && today() >= startsOn ? weekOf(today() < endsOn ? today() : endsOn) : null);
  if (!supabase) {
    for (const p of demoStore()) {
      const person = p.people.find((x) => x.keys.some((k) => k.key === key));
      if (!person) continue;
      const k = person.keys.find((x) => x.key === key)!;
      const running = p.status === "running";
      const thisWeek = week(p.startsOn, p.endsOn, running);
      return {
        key,
        programme: p.name,
        orgName: person.name,
        team: k.team,
        language: p.locale === "en" ? "en" : "da",
        respondentMode: p.respondentMode,
        running,
        stage: person.openStage,
        week: thisWeek,
        baselineTools: person.tools.filter((t) => t.stage === "baseline").map((t) => t.name),
        answered: p.respondentMode === "ambassador" && p.pulseAnswers.some((a) => a.unit === person.orgId && a.period === thisWeek),
      };
    }
    return null;
  }
  const { data } = await supabase.rpc("programme_public", { p_key: key });
  if (!data) return null;
  const d = data as { programme: string; orgName: string; team: string | null; language: string; respondentMode: "employees" | "ambassador"; startsOn: string; endsOn: string; running: boolean; stage: PublicProgramme["stage"]; baselineTools?: unknown; answered?: unknown };
  return {
    key,
    programme: d.programme,
    orgName: d.orgName,
    team: d.team,
    language: d.language === "en" ? "en" : "da",
    respondentMode: d.respondentMode,
    running: d.running,
    stage: d.stage,
    week: week(d.startsOn, d.endsOn, d.running),
    baselineTools: Array.isArray(d.baselineTools) ? d.baselineTools.filter((t): t is string => typeof t === "string").slice(0, 12) : [],
    answered: d.answered === true,
  };
}

/** Saves one weekly pulse through the capped insert. The answers are already checked (cleanPulse). */
export async function savePulse(key: string, week: string, answers: Record<string, unknown>): Promise<boolean> {
  const supabase = await createClient();
  if (!supabase) {
    for (const p of demoStore()) {
      const person = p.people.find((x) => x.keys.some((k) => k.key === key));
      if (!person) continue;
      p.pulseAnswers.push({ unit: person.orgId, period: week, answers });
      return true;
    }
    return false;
  }
  const { error } = await supabase.rpc("programme_checkin", { p_key: key, p_period: week, p_answers: answers });
  return !error;
}

/* Sharing with a project group ------------------------------------------------------------ */

/** Turns the read-only link on (a new key each time) or off. */
export async function setShare(programmeId: string, on: boolean): Promise<boolean> {
  const supabase = await createClient();
  if (!supabase) {
    const p = demoStore().find((x) => x.id === programmeId);
    if (!p) return false;
    p.shareKey = on ? randomUUID().replaceAll("-", "") : null;
    return true;
  }
  const member = await currentMember();
  if (member?.role !== "admin") return false;
  const shareId = on ? randomUUID() : null;
  const key = shareId ? derivedKey(`programme-share:${shareId}`) : null;
  if (on && !key) return false;
  const { error } = await member.supabase
    .from("programmes")
    .update({ share_id: shareId, share_key_hash: key ? hash(key) : null })
    .eq("id", programmeId)
    .eq("owner_org_id", member.orgId);
  return !error;
}

type SharedRaw = {
  id: string; name: string; scope: ProgrammeDetail["scope"]; respondentMode: ProgrammeDetail["respondentMode"]; locale: string;
  startsOn: string; endsOn: string; status: ProgrammeDetail["status"]; config: unknown; minGroupSize: number;
  participants: { orgId: string; name: string; cohort: string | null; track: string | null }[];
  teams: string[];
  // The weekly pulse per participant and week, from the group floor up.
  pulse?: Parameters<typeof asPulseRow>[0][];
  // The AI tools named per participant and stage, from the group floor up.
  tools: { orgId: string; stage: ConvStage; name: string; usedFor: string[] | null; users: number | null; value: string[] | null; minutesSavedPerWeek: number; interviews: number }[];
  cards: { orgId: string; stage: ConvStage; title: string; minutesPerWeek: number; hoursSavedPerWeek: number; isFocus: boolean; interviews: number }[];
};

/** The overview behind a share link: consented companies only, no links, invites or contacts. */
export async function getSharedProgramme(key: string): Promise<ProgrammeDetail | null> {
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(key)) return null;
  const supabase = await createClient();
  if (!supabase) {
    const p = demoStore().find((x) => x.shareKey === key);
    if (!p) return null;
    const detail = await getProgramme(p.id);
    if (!detail) return null;
    return { ...detail, shareUrl: null, participantList: detail.participantList.filter((x) => x.consent === "given").map(stripPrivate) };
  }
  const { data } = await supabase.rpc("programme_share", { p_key: key });
  const raw = data as SharedRaw | null;
  const config = raw && parseConfig(raw.config);
  if (!raw || !config) return null;
  const cards: CardRow[] = raw.cards.map((c) => ({ unit: c.orgId, stage: c.stage, title: c.title, minutesPerWeek: c.minutesPerWeek, hoursSavedPerWeek: Number(c.hoursSavedPerWeek), isFocus: c.isFocus, interviews: c.interviews }));
  const tools: ToolRow[] = (raw.tools ?? []).map((t) => ({ unit: t.orgId, stage: t.stage, name: t.name, usedFor: t.usedFor ?? [], users: t.users, value: t.value ?? [], minutesSavedPerWeek: t.minutesSavedPerWeek, interviews: t.interviews }));
  const participantList: Participant[] = raw.participants.map((x) => ({
    ...x,
    consent: "given",
    contactName: null,
    contactEmail: null,
    inviteUrl: null,
    links: [],
    openStage: null,
    baselineDone: cards.some((c) => c.unit === x.orgId && c.stage === "baseline") || tools.some((t) => t.unit === x.orgId && t.stage === "baseline"),
  }));
  const base = { id: raw.id, name: raw.name, scope: raw.scope, respondentMode: raw.respondentMode, startsOn: raw.startsOn, endsOn: raw.endsOn, status: raw.status, locale: raw.locale, config, example: false };
  const pulse = (raw.pulse ?? []).flatMap((r) => asPulseRow(r) ?? []);
  return { ...assemble(base, participantList, cards, tools, pulse, Math.max(MIN_GROUP_SIZE, raw.minGroupSize), "owner"), shareUrl: null };
}

const stripPrivate = (x: Participant): Participant => ({ ...x, contactName: null, contactEmail: null, inviteUrl: null, invite: null, links: [], openStage: null });
