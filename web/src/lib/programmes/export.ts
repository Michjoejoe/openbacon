import type { Messages } from "../i18n/en";
import type { Cell, Sheet } from "../xlsx";
import type { ProgrammeDetail } from "./types";

// A programme as workbook sheets: the same numbers the page shows, one sheet per kind of data,
// with plain numbers so they can be summed and charted. Built from ProgrammeDetail, which has
// already passed the group floor, and it leaves out links, invitations and contacts.

type T = Messages["programmes"];

const hours = (minutes: number) => Math.round((minutes / 60) * 10) / 10;

export function programmeSheets(p: ProgrammeDetail, t: T, today: string): Sheet[] {
  const x = t.detail.export;
  const c = x.columns;
  const yes = (v: boolean) => (v ? x.yes : x.no);
  const name = (unit: string) => p.unitNames[unit] ?? unit;
  const stage = (s: string) => (t.detail.stageNames as Record<string, string>)[s] ?? s;
  const n = p.numbers;

  const overview: Cell[][] = [
    [x.overview.programme, p.name],
    [x.overview.period, `${p.startsOn} – ${p.endsOn}`],
    [x.overview.participants, p.participants],
    [x.overview.shown, n.shownUnits],
    [x.overview.baselineDone, n.baselineDone],
    [x.overview.useCases, n.useCases],
    [x.overview.tools, n.toolCount],
    [x.overview.expected, hours(n.expectedSavedPerWeek)],
    [x.overview.saved, hours(n.savedMinutes)],
    [x.overview.minGroup, p.minGroupSize],
    [x.overview.exported, today],
    ...(p.example ? [[x.overview.example, x.yes]] : []),
  ];

  const units = new Map(n.units.map((u) => [u.unit, u]));
  const companies: Cell[][] = [
    [c.company, c.cohort, t.company.level, c.consent, c.baseline, c.end, c.useCases, c.taskHours, c.expectedHours, c.savedHours, c.progress, c.toolsBaseline, c.toolsNow, c.newTools],
    ...p.participantList.map((part) => {
      const u = units.get(part.orgId);
      return [
        part.name,
        part.cohort,
        part.track ? (t.company.levels[part.track] ?? part.track) : null,
        x.consent[part.consent],
        yes(part.baselineDone),
        u ? yes(u.endDone) : null,
        u?.useCases ?? null,
        u ? hours(u.taskMinutesPerWeek) : null,
        u ? hours(u.expectedSavedPerWeek) : null,
        u ? hours(u.savedMinutes) : null,
        u?.latestProgress ?? null,
        u ? [...new Set(u.tools.map((tool) => tool.name))].join(", ") : null,
        u?.toolsNow.join(", ") ?? null,
        u?.newTools.join(", ") ?? null,
      ];
    }),
  ];

  const useCases: Cell[][] = [
    [c.company, c.stage, c.title, c.hoursWeek, c.expectedHours, c.focus, c.interviews],
    ...p.cards.map((card) => [name(card.unit), stage(card.stage), card.title, hours(card.minutesPerWeek), card.hoursSavedPerWeek, yes(card.isFocus), card.interviews]),
  ];

  const tools: Cell[][] = [
    [c.company, c.stage, c.tool, c.usedFor, c.users, c.value, c.expectedHours, c.interviews],
    ...p.tools.map((tool) => [name(tool.unit), stage(tool.stage), tool.name, tool.usedFor.join("; "), tool.users, tool.value.join("; "), hours(tool.minutesSavedPerWeek), tool.interviews]),
  ];

  const pulse: Cell[][] = [
    [c.company, c.week, c.answers, c.hoursSaved, c.weekProgress, c.toolsUsed, c.learned],
    ...[...p.pulse]
      .sort((a, b) => name(a.unit).localeCompare(name(b.unit)) || a.period.localeCompare(b.period))
      .map((row) => [
        name(row.unit),
        row.period,
        row.answers,
        hours(row.minutes),
        row.progress,
        Object.entries(row.tools)
          .sort((a, b) => b[1] - a[1])
          .map(([tool, count]) => (count > 1 ? `${tool} (${count})` : tool))
          .join(", "),
        row.learned,
      ]),
  ];

  const weeks: Cell[][] = [
    [c.week, c.answered, c.hoursSaved, c.toolCount, c.weekProgress],
    ...n.weeks.map((w) => [w.period, w.answered, hours(w.minutes), w.tools, w.progress]),
  ];

  return [
    { name: x.sheets.overview, rows: overview },
    { name: x.sheets.companies, rows: companies },
    { name: x.sheets.useCases, rows: useCases },
    { name: x.sheets.tools, rows: tools },
    { name: x.sheets.pulse, rows: pulse },
    { name: x.sheets.weeks, rows: weeks },
  ];
}
