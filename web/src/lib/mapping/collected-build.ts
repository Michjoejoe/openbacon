// What a round has collected, for the Overview: time on the tasks per person and per department,
// how many use AI for them, the AI tools in use, and what holds people back or what they suggest.
// Pure, so it is tested without a database. Team level only, and nothing below the minimum group:
// a department shows once it has enough answers, a task or tool once enough answers named it.

export type CollectedData = {
  answers: { id: string; team: string }[];
  findings: { answer: string; title: string; minutes: number; aiInUse: boolean | null }[];
  tools: { answer: string; name: string }[];
  insights: { answer: string; kind: string; text: string }[];
};

export type Collected = {
  enough: boolean;
  minGroupSize: number;
  answers: number;
  // Minutes a week per person on the tasks people named, on average.
  minutesPerPerson: number | null;
  // Share of the named tasks where people already use AI. Null when nobody was asked.
  aiShare: number | null;
  teams: { name: string; answers: number; minutesPerPerson: number; topTask: string | null }[];
  tools: { name: string; answers: number }[];
  blockers: { text: string; answers: number }[];
  ideas: { text: string; answers: number }[];
};

const key = (s: string) => s.trim().toLowerCase();

function grouped<T extends { answer: string }>(rows: T[], label: (r: T) => string) {
  const by = new Map<string, { text: string; answers: Set<string> }>();
  for (const r of rows) {
    const g = by.get(key(label(r))) ?? { text: label(r).trim(), answers: new Set<string>() };
    g.answers.add(r.answer);
    by.set(key(label(r)), g);
  }
  return [...by.values()].map((g) => ({ text: g.text, answers: g.answers.size })).sort((a, b) => b.answers - a.answers || a.text.localeCompare(b.text));
}

export function buildCollected(data: CollectedData, floor: number): Collected {
  const n = data.answers.length;
  const empty: Collected = { enough: false, minGroupSize: floor, answers: n, minutesPerPerson: null, aiShare: null, teams: [], tools: [], blockers: [], ideas: [] };
  if (n < floor) return empty;

  const teamOf = new Map(data.answers.map((a) => [a.id, a.team]));
  const total = (rows: CollectedData["findings"]) => rows.reduce((s, f) => s + f.minutes, 0);
  const asked = data.findings.filter((f) => typeof f.aiInUse === "boolean");

  const teams = [...new Set(data.answers.map((a) => a.team))]
    .map((name) => {
      const answers = data.answers.filter((a) => a.team === name).length;
      const rows = data.findings.filter((f) => teamOf.get(f.answer) === name);
      const top = grouped(rows, (r) => r.title).find((g) => g.answers >= floor);
      return { name, answers, minutesPerPerson: Math.round(total(rows) / Math.max(answers, 1)), topTask: top?.text ?? null };
    })
    // A department with fewer answers than the minimum group is left out, so nobody can be singled out.
    .filter((t) => t.answers >= floor)
    .sort((a, b) => b.minutesPerPerson - a.minutesPerPerson);

  return {
    ...empty,
    enough: true,
    minutesPerPerson: Math.round(total(data.findings) / n),
    aiShare: asked.length >= floor ? asked.filter((f) => f.aiInUse).length / asked.length : null,
    teams,
    tools: grouped(data.tools, (t) => t.name).filter((g) => g.answers >= floor).map((g) => ({ name: g.text, answers: g.answers })),
    blockers: grouped(data.insights.filter((i) => i.kind === "blocker"), (i) => i.text).slice(0, 3),
    ideas: grouped(data.insights.filter((i) => i.kind === "idea"), (i) => i.text).slice(0, 3),
  };
}
