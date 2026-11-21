import { CHALLENGE_KINDS, type ChallengeKind, type Fix } from "../interview/purposes";
import { ACROSS_COMPANY, mostCommon, normTitle } from "./catalogue";
import type { MappingProgress } from "./types";

// The baseline (nulpunkt) from a challenges round: what makes the work harder, by kind, by
// department and between departments. Pure, so it is tested without a database.
//
// Privacy, as in the catalogue: nothing before minGroupSize answers in total, and a
// department's name only once it has that many answers itself. Smaller departments are pooled.

export type ChallengeFinding = {
  id: string;
  title: string;
  team: string;
  minutesPerWeek: number;
  kind: ChallengeKind;
  otherTeams: string[];
  fix: Fix | null;
  idea: string | null;
};

/** Challenges that mean the same thing, merged across people. */
export type Theme = {
  title: string;
  kind: ChallengeKind;
  fix: Fix | null;
  mentions: number;
  hoursPerWeek: number;
  teams: string[];
  idea: string | null;
};

export type Handoff = { teams: [string, string]; mentions: number; hoursPerWeek: number };

export type BaselineTeam = { name: string; responses: number; mentions: number; hoursPerWeek: number; topKind: ChallengeKind | null };

export type Baseline = {
  open: boolean;
  responses: number;
  minGroupSize: number;
  totals: { mentions: number; themes: number; hoursPerWeek: number; fixable: { mentions: number; hoursPerWeek: number }; process: { mentions: number; hoursPerWeek: number } };
  byKind: Record<ChallengeKind, { mentions: number; hoursPerWeek: number; themes: Theme[] }>;
  handoffs: Handoff[];
  teams: BaselineTeam[];
};

/** A grouping from Claude: which findings belong together, and the theme's title. */
export type ThemeGroup = { title: string; findingIds: string[] };

const hours = (findings: { minutesPerWeek: number }[]) => Math.round((findings.reduce((n, f) => n + f.minutesPerWeek, 0) / 60) * 10) / 10;

const fixable = (fix: Fix | null) => fix === "ai" || fix === "automation";

/** Without Claude: same kind and same title means the same challenge. */
export function themesByTitle(findings: ChallengeFinding[]): ThemeGroup[] {
  const groups = new Map<string, ChallengeFinding[]>();
  for (const f of findings) {
    const key = `${f.kind}:${normTitle(f.title)}`;
    groups.set(key, [...(groups.get(key) ?? []), f]);
  }
  return [...groups.values()].map((list) => ({ title: list[0].title, findingIds: list.map((f) => f.id) }));
}

export function buildBaseline(findings: ChallengeFinding[], progress: MappingProgress, groups?: ThemeGroup[] | null): Baseline {
  const minGroupSize = progress.minGroupSize;
  const open = progress.responses >= minGroupSize;
  const empty = { mentions: 0, hoursPerWeek: 0, themes: [] as Theme[] };
  const closed: Baseline = {
    open,
    responses: progress.responses,
    minGroupSize,
    totals: { mentions: 0, themes: 0, hoursPerWeek: 0, fixable: { mentions: 0, hoursPerWeek: 0 }, process: { mentions: 0, hoursPerWeek: 0 } },
    byKind: { task: { ...empty }, process: { ...empty }, coordination: { ...empty } },
    handoffs: [],
    teams: [],
  };
  if (!open) return closed;

  // Departments below the threshold are pooled, so no one can be singled out.
  const big = new Set(progress.teams.filter((t) => t.responses >= minGroupSize).map((t) => t.name));
  const shown = (team: string) => (big.has(team) ? team : ACROSS_COMPANY);
  const visible = findings.map((f) => ({ ...f, team: shown(f.team) }));
  const byId = new Map(visible.map((f) => [f.id, f]));

  // Every finding belongs to exactly one theme. Claude's grouping first; anything it missed
  // falls back to the title rule.
  const seen = new Set<string>();
  const themed: { title: string; list: typeof visible }[] = [];
  for (const g of groups ?? []) {
    const list = g.findingIds.map((id) => byId.get(id)).filter((f): f is (typeof visible)[number] => !!f && !seen.has(f.id));
    if (!list.length) continue;
    list.forEach((f) => seen.add(f.id));
    themed.push({ title: g.title, list });
  }
  for (const g of themesByTitle(visible.filter((f) => !seen.has(f.id)))) {
    themed.push({ title: g.title, list: g.findingIds.map((id) => byId.get(id)!) });
  }

  const themes: Theme[] = themed
    .map(({ title, list }) => ({
      title,
      kind: mostCommon(list.map((f) => f.kind)) as ChallengeKind,
      fix: (mostCommon(list.map((f) => f.fix ?? "")) || null) as Fix | null,
      mentions: list.length,
      hoursPerWeek: hours(list),
      teams: [...new Set(list.map((f) => f.team))].sort(),
      idea: list.find((f) => f.idea)?.idea ?? null,
    }))
    .sort((a, b) => b.mentions - a.mentions || b.hoursPerWeek - a.hoursPerWeek);

  const byKind = Object.fromEntries(
    CHALLENGE_KINDS.map((kind) => {
      const list = visible.filter((f) => f.kind === kind);
      return [kind, { mentions: list.length, hoursPerWeek: hours(list), themes: themes.filter((t) => t.kind === kind).slice(0, 5) }];
    }),
  ) as Baseline["byKind"];

  // Where work crosses departments: one pair per finding and other team, in a fixed order.
  // The other department is the one being talked about, not the one who answered, so its
  // name can show; the answering side is pooled like everywhere else.
  const pairs = new Map<string, { teams: [string, string]; list: typeof visible }>();
  for (const f of visible) {
    for (const other of f.otherTeams) {
      if (other === f.team) continue;
      const teams = [f.team, other].sort() as [string, string];
      const key = teams.join("\u0000");
      const entry = pairs.get(key) ?? { teams, list: [] };
      entry.list.push(f);
      pairs.set(key, entry);
    }
  }
  const handoffs = [...pairs.values()]
    .map(({ teams, list }) => ({ teams, mentions: list.length, hoursPerWeek: hours(list) }))
    .sort((a, b) => b.mentions - a.mentions || b.hoursPerWeek - a.hoursPerWeek)
    .slice(0, 8);

  const teamNames = [...new Set(visible.map((f) => f.team))].sort((a, b) => (a === ACROSS_COMPANY ? 1 : b === ACROSS_COMPANY ? -1 : a.localeCompare(b)));
  const teams = teamNames.map((name) => {
    const list = visible.filter((f) => f.team === name);
    const responses = name === ACROSS_COMPANY ? progress.teams.filter((t) => !big.has(t.name)).reduce((n, t) => n + t.responses, 0) : (progress.teams.find((t) => t.name === name)?.responses ?? 0);
    return { name, responses, mentions: list.length, hoursPerWeek: hours(list), topKind: list.length ? (mostCommon(list.map((f) => f.kind)) as ChallengeKind) : null };
  });

  const fixList = visible.filter((f) => fixable(f.fix));
  const processList = visible.filter((f) => f.fix === "process");
  return {
    open,
    responses: progress.responses,
    minGroupSize,
    totals: {
      mentions: visible.length,
      themes: themes.length,
      hoursPerWeek: hours(visible),
      fixable: { mentions: fixList.length, hoursPerWeek: hours(fixList) },
      process: { mentions: processList.length, hoursPerWeek: hours(processList) },
    },
    byKind,
    handoffs,
    teams,
  };
}
