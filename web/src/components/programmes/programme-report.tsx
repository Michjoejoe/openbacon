import Link from "next/link";
import type { Formatter } from "@/lib/i18n/format-bound";
import type { Messages } from "@/lib/i18n/messages";
import { duration } from "@/lib/programmes/format";
import { beforeAfter, type UnitNumbers } from "@/lib/programmes/progress";
import type { Participant, ProgrammeDetail } from "@/lib/programmes/types";
import { Badge, Card, KpiRow } from "../ui";
import { WeekBars } from "./week-bars";

export type State = keyof Messages["programmes"]["detail"]["states"];
// Colour is a signal: green went well, blue is information, purple waits on a person.
export const DOT: Partial<Record<State, string>> = { end: "var(--viz-value)", baseline: "var(--viz-info)", pending: "var(--viz-decide)" };

export function stateOf(unit: UnitNumbers | undefined, person: Participant | undefined): State {
  if (person?.consent === "pending") return "pending";
  if (person?.consent === "withdrawn") return "withdrawn";
  if (unit?.endDone) return "end";
  if (unit?.baselineDone) return "baseline";
  return "noBaseline";
}

function StateBadge({ state, t }: { state: State; t: Messages["programmes"]["detail"] }) {
  return (
    <Badge size="sm" className="gap-1.5">
      {DOT[state] && <span className="h-1.5 w-1.5 flex-none rounded-pill" style={{ background: DOT[state] }} aria-hidden="true" />}
      {t.states[state]}
    </Badge>
  );
}

/**
 * The programme's numbers: an overview (companies, hours saved, use cases, AI tools), progress
 * week by week from the pulse, one row per company, what they learned, the tools across the
 * programme, the use cases to work on, and before and after. The same in the app and on the
 * project group's share page.
 */
export function ProgrammeReport({ p, t, format, companyHref }: { p: ProgrammeDetail; t: Messages; format: Formatter; companyHref?: (orgId: string) => string }) {
  const d = t.programmes.detail;
  const n = p.numbers;
  const name = (orgId: string) => p.unitNames[orgId] ?? orgId;
  const toolNames = n.tools.slice(0, 3).map((x) => x.name).join(", ");

  // What they learned: the latest answer per company. In employees mode only a count, never text.
  const learned = n.units.flatMap((u) => {
    const w = [...u.weeks].reverse().find((x) => x.learned !== null && x.learned !== "" && x.learned !== 0);
    if (!w) return [];
    return [{ unit: u.unit, period: w.period, text: typeof w.learned === "number" ? d.learnedCount(w.learned, w.answers) : String(w.learned) }];
  });

  // Use cases: the heavy tasks with an AI idea, biggest expected saving first.
  const useCases = p.cards
    .filter((c) => c.stage === "baseline" && c.hoursSavedPerWeek > 0)
    .sort((a, b) => b.hoursSavedPerWeek - a.hoursSavedPerWeek)
    .slice(0, 8);

  // Before and after: baseline against the end (or the latest follow-up), per participant.
  const after = p.cards.some((c) => c.stage === "end") ? "end" : p.cards.some((c) => c.stage === "followup") ? "followup" : null;
  const comparisons = after
    ? [...new Set(p.cards.map((c) => c.unit))].map((unit) => ({
        unit,
        name: name(unit),
        rows: beforeAfter(
          p.cards.filter((c) => c.unit === unit && c.stage === "baseline"),
          p.cards.filter((c) => c.unit === unit && c.stage === after),
        ),
      }))
    : [];

  return (
    <>
      <KpiRow
        label={d.progressTitle}
        items={[
          { label: d.companiesKpi, value: String(p.participantList.length), note: d.companiesNote(n.baselineDone) },
          { label: d.savedKpi, value: duration(n.savedMinutes, d, format), note: d.savedNote(duration(n.expectedSavedPerWeek, d, format)), trend: n.weeks.length > 1 ? n.weeks.map((w) => w.minutes) : undefined, color: "var(--viz-value)" },
          { label: d.useCasesKpi, value: String(n.useCases), note: n.useCases ? d.useCasesNote(duration(n.expectedSavedPerWeek, d, format)) : undefined },
          { label: d.toolsKpi, value: String(n.toolCount), note: toolNames || undefined },
        ]}
      />

      <Card className="flex flex-col gap-4 p-5 md:p-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-card-title text-ink-strong">{d.progressTitle}</h2>
          <p className="text-meta text-ink-subtle">{d.progressHelp}</p>
        </div>
        {n.weeks.every((w) => w.answered === 0) ? (
          <p className="text-small text-ink-muted">{d.noPulse}</p>
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
            <WeekBars title={d.chartLabel} bars={n.weeks.map((w) => ({ period: w.period, label: format.shortDate(w.period), value: duration(w.minutes, d, format), amount: w.minutes }))} />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-small">
                <thead className="text-meta text-ink-muted">
                  <tr className="border-b border-line">
                    <th scope="col" className="py-2 pr-3 font-medium">{d.weekCol}</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">{d.answeredCol}</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">{d.savedWeekCol}</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">{d.toolsWeekCol}</th>
                    <th scope="col" className="py-2 pl-3 text-right font-medium">{d.progressCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {[...n.weeks].reverse().map((w) => (
                    <tr key={w.period} className="h-9 border-b border-line last:border-b-0">
                      <th scope="row" className="pr-3 font-normal text-ink">{format.date(w.period)}</th>
                      <td className="px-3 text-right tabular-nums">{d.of(w.answered, n.shownUnits)}</td>
                      <td className="px-3 text-right tabular-nums">{w.answered ? duration(w.minutes, d, format) : "–"}</td>
                      <td className="px-3 text-right tabular-nums">{w.answered ? w.tools : "–"}</td>
                      <td className="pl-3 text-right tabular-nums">{w.progress === null ? "–" : format.number(w.progress)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>

      <Card className="overflow-x-auto">
        {p.participantList.length === 0 ? (
          <p className="p-5 text-body text-ink-muted">{d.noData}</p>
        ) : (
          <table className="w-full min-w-[880px] text-left text-small">
            <thead className="text-meta text-ink-muted">
              <tr className="border-b border-line">
                <th scope="col" className="px-5 py-2.5 font-medium">{d.company}</th>
                {p.scope === "cluster" && <th scope="col" className="px-3 py-2.5 font-medium">{d.cohort}</th>}
                <th scope="col" className="px-3 py-2.5 font-medium">{d.toolsCol}</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">{d.taskCol}</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">{d.expectedCol}</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">{d.savedTotalCol}</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">{d.progressNowCol}</th>
                <th scope="col" className="px-5 py-2.5 font-medium">{d.state}</th>
              </tr>
            </thead>
            <tbody>
              {p.participantList.map((person) => {
                const unit = n.units.find((u) => u.unit === person.orgId);
                const state = stateOf(unit, person);
                const shown = !!unit?.baselineDone;
                return (
                  <tr key={person.orgId} className="h-11 border-b border-line last:border-b-0 md:h-10">
                    <th scope="row" className="px-5 font-medium text-ink-strong">
                      {companyHref ? (
                        <Link href={companyHref(person.orgId)} aria-label={d.openCompany(person.name)} className="-mx-2 inline-flex min-h-11 items-center rounded-sm px-2 text-ink-strong underline decoration-line-strong underline-offset-4 hover:bg-fill-hover hover:decoration-ink-strong md:min-h-8">
                          {person.name}
                        </Link>
                      ) : (
                        person.name
                      )}
                    </th>
                    {p.scope === "cluster" && <td className="px-3 text-ink-muted">{person.cohort ?? "–"}</td>}
                    <td className="max-w-[240px] truncate px-3 text-ink">
                      {shown && unit!.tools.length ? `${unit!.tools.length} · ${unit!.tools.map((x) => x.name).join(", ")}` : "–"}
                      {unit && unit.newTools.length > 0 && <span className="ml-1.5 text-meta text-ink-muted">{d.toolsNowNew(unit.newTools.length)}</span>}
                    </td>
                    <td className="px-3 text-right tabular-nums">{shown ? duration(unit!.taskMinutesPerWeek, d, format) : "–"}</td>
                    <td className="px-3 text-right tabular-nums">{shown ? duration(unit!.expectedSavedPerWeek, d, format) : "–"}</td>
                    <td className="px-3 text-right tabular-nums">{unit?.weeks.length ? duration(unit.savedMinutes, d, format) : "–"}</td>
                    <td className="px-3 text-right tabular-nums">{unit?.latestProgress != null ? `${format.number(unit.latestProgress)}/5` : "–"}</td>
                    <td className="px-5">
                      <StateBadge state={state} t={d} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>

      {learned.length > 0 && (
        <Card className="flex flex-col gap-3 p-5 md:p-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-card-title text-ink-strong">{d.learnedTitle}</h2>
            <p className="text-meta text-ink-subtle">{d.learnedHelp}</p>
          </div>
          <ul className="flex flex-col">
            {learned.map((l) => (
              <li key={l.unit} className="flex flex-col gap-0.5 border-b border-line py-2.5 last:border-b-0 sm:flex-row sm:gap-4">
                <span className="text-small font-medium text-ink-strong sm:w-48 sm:flex-none">{name(l.unit)}</span>
                <span className="text-small text-ink">{l.text}</span>
                <span className="text-meta text-ink-subtle sm:ml-auto sm:flex-none">{format.date(l.period)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {n.tools.length > 0 && (
        <Card className="flex flex-col gap-3 overflow-x-auto p-5 md:p-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-card-title text-ink-strong">{d.toolsTitle}</h2>
            <p className="text-meta text-ink-subtle">{d.toolsHelp}</p>
          </div>
          <table className="w-full min-w-[640px] text-left text-small">
            <thead className="text-meta text-ink-muted">
              <tr className="border-b border-line">
                <th scope="col" className="py-2 pr-3 font-medium">{d.toolName}</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">{d.companiesCol}</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">{d.usersCol}</th>
                <th scope="col" className="px-3 py-2 font-medium">{d.usedForCol}</th>
                <th scope="col" className="py-2 pl-3 font-medium">{d.valueCol}</th>
              </tr>
            </thead>
            <tbody>
              {n.tools.map((tool) => (
                <tr key={tool.name} className="border-b border-line align-top last:border-b-0">
                  <th scope="row" className="py-2.5 pr-3 font-medium text-ink-strong">{tool.name}</th>
                  <td className="px-3 py-2.5 text-right tabular-nums">{tool.companies}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{tool.users ?? "–"}</td>
                  <td className="px-3 py-2.5 text-ink-muted">{tool.usedFor.join(" · ") || "–"}</td>
                  <td className="py-2.5 pl-3 text-ink-muted">{tool.value.join(" · ") || "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {useCases.length > 0 && (
        <Card className="flex flex-col gap-3 p-5 md:p-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-card-title text-ink-strong">{d.useCasesTitle}</h2>
            <p className="text-meta text-ink-subtle">{d.useCasesHelp}</p>
          </div>
          <table className="w-full text-left text-small">
            <thead className="text-meta text-ink-muted">
              <tr className="border-b border-line">
                <th scope="col" className="py-2 pr-3 font-medium">{d.task}</th>
                <th scope="col" className="hidden px-3 py-2 font-medium sm:table-cell">{d.company}</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">{d.timeCol}</th>
                <th scope="col" className="py-2 pl-3 text-right font-medium">{d.savedCol}</th>
              </tr>
            </thead>
            <tbody>
              {useCases.map((c) => (
                <tr key={`${c.unit}-${c.title}`} className="border-b border-line align-top last:border-b-0">
                  <th scope="row" className="py-2.5 pr-3 font-normal text-ink">
                    {c.title}
                    <span className="block text-meta text-ink-subtle sm:hidden">{name(c.unit)}</span>
                  </th>
                  <td className="hidden px-3 py-2.5 text-ink-muted sm:table-cell">{name(c.unit)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{duration(c.minutesPerWeek, d, format)}</td>
                  <td className="py-2.5 pl-3 text-right tabular-nums">{duration(Math.round(c.hoursSavedPerWeek * 60), d, format)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {comparisons.length > 0 && (
        <Card className="flex flex-col gap-4 p-5 md:p-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-card-title text-ink-strong">{d.beforeAfter}</h2>
            <p className="text-meta text-ink-subtle">{d.beforeAfterHelp}</p>
          </div>
          {comparisons.map((c) => (
            <table key={c.unit} className="w-full text-left text-small">
              <caption className="pb-1 text-left text-small font-medium text-ink-strong">{c.name}</caption>
              <thead className="text-meta text-ink-muted">
                <tr className="border-b border-line">
                  <th scope="col" className="py-2 font-medium">{d.task}</th>
                  <th scope="col" className="py-2 text-right font-medium">{d.before}</th>
                  <th scope="col" className="py-2 text-right font-medium">{d.after}</th>
                </tr>
              </thead>
              <tbody>
                {c.rows.map((r) => (
                  <tr key={r.title} className="h-9 border-b border-line last:border-b-0">
                    <th scope="row" className="font-normal text-ink">{r.title}</th>
                    <td className="text-right tabular-nums">{duration(r.before, d, format)}</td>
                    <td className="text-right tabular-nums">{r.after === null ? "–" : duration(r.after, d, format)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </Card>
      )}
    </>
  );
}
