// What a round found per point of its plan. Pure, so it is tested without a database.
// Team or company level only: nothing shows until the round has enough answers, insights are
// counted, not attributed, and a task only shows when enough answers named it.

import type { Point } from "../interview/plan";

export type PointData = {
  answers: number;
  // One entry per answer: point number → partial or complete.
  coverage: Record<string, string>[];
  insights: { answer: string; kind: string; text: string; point: number | null }[];
  tasks: { answer: string; title: string; minutes: number }[];
};

export type PointAnswer = {
  n: number;
  text: string;
  depth: Point["depth"];
  standard: boolean;
  complete: number;
  partial: number;
  // Up to three, most mentioned first. Text as people said it, never who said it.
  insights: { kind: string; text: string; mentions: number }[];
};

export type PointAnswers = {
  enough: boolean;
  minGroupSize: number;
  answers: number;
  points: PointAnswer[];
  // The tasks most answers named, with the average time. Shown under the plan's first point.
  tasks: { title: string; mentions: number; minutes: number }[];
};

const key = (s: string) => s.trim().toLowerCase();

export function buildPointAnswers(points: Point[], data: PointData, floor: number): PointAnswers {
  const enough = data.answers >= floor;
  const base = { enough, minGroupSize: floor, answers: data.answers };
  if (!enough) return { ...base, points: [], tasks: [] };

  const perPoint = points.map((p, i): PointAnswer => {
    const n = i + 1;
    const statuses = data.coverage.map((c) => c[String(n)]);
    const grouped = new Map<string, { kind: string; text: string; answers: Set<string> }>();
    for (const x of data.insights.filter((x) => x.point === n)) {
      const g = grouped.get(key(x.text)) ?? { kind: x.kind, text: x.text.trim(), answers: new Set<string>() };
      g.answers.add(x.answer);
      grouped.set(key(x.text), g);
    }
    return {
      n,
      text: p.text,
      depth: p.depth,
      standard: p.standard,
      complete: statuses.filter((s) => s === "complete").length,
      partial: statuses.filter((s) => s === "partial").length,
      insights: [...grouped.values()]
        .map((g) => ({ kind: g.kind, text: g.text, mentions: g.answers.size }))
        .sort((a, b) => b.mentions - a.mentions || a.text.localeCompare(b.text))
        .slice(0, 3),
    };
  });

  const byTask = new Map<string, { title: string; answers: Set<string>; minutes: number[] }>();
  for (const t of data.tasks) {
    const g = byTask.get(key(t.title)) ?? { title: t.title.trim(), answers: new Set<string>(), minutes: [] };
    g.answers.add(t.answer);
    g.minutes.push(t.minutes);
    byTask.set(key(t.title), g);
  }
  const tasks = [...byTask.values()]
    .filter((g) => g.answers.size >= floor)
    .map((g) => ({ title: g.title, mentions: g.answers.size, minutes: Math.round(g.minutes.reduce((n, m) => n + m, 0) / g.minutes.length) }))
    .sort((a, b) => b.mentions - a.mentions || b.minutes - a.minutes)
    .slice(0, 3);

  return { ...base, points: perPoint, tasks };
}
