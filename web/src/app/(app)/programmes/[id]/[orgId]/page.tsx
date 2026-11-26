import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/copy-button";
import { SetCrumbs } from "@/components/crumbs";
import { DOT, stateOf } from "@/components/programmes/programme-report";
import { ManageInvite } from "@/components/programmes/renew-invite";
import { WeekBars } from "@/components/programmes/week-bars";
import { AgentNote, Badge, Card, KpiRow, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/guard";
import { getFormat, getT } from "@/lib/i18n/server";
import { duration } from "@/lib/programmes/format";
import { inviteState } from "@/lib/programmes/invite";
import { beforeAfter } from "@/lib/programmes/progress";
import { getProgramme } from "@/lib/programmes/store";

type Props = { params: Promise<{ id: string; orgId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ id, orgId }, t] = await Promise.all([params, getT()]);
  const p = await getProgramme(id);
  const person = p?.participantList.find((x) => x.orgId === decodeURIComponent(orgId));
  return { title: person && p ? `${person.name} · ${p.name} · Bacon` : t.programmes.metaTitle };
}

// One company in a programme, from its conversations: the AI tools it uses (what for, how many
// use them, what they give), the tasks that take a lot of time, the hour counter (time AI is
// expected to save a week) and before/after. Only the organisation that runs the programme sees
// it, and only what the company has agreed to share.
export default async function ProgrammeCompanyPage({ params }: Props) {
  await requireAdmin();
  const { id, orgId: rawOrg } = await params;
  const orgId = decodeURIComponent(rawOrg);
  const [t, format, p] = await Promise.all([getT(), getFormat(), getProgramme(id)]);
  if (!p || p.role !== "owner") notFound();
  const person = p.participantList.find((x) => x.orgId === orgId);
  if (!person) notFound();

  const d = t.programmes.detail;
  const c = t.programmes.company;
  const fi = t.programmes.flow.invite;
  const invite = inviteState(person, new Date());
  const unit = p.numbers.units.find((u) => u.unit === orgId);
  const weeks = p.numbers.weeks.map((w) => w.period);
  const state = stateOf(unit, person);
  const shared = person.consent === "given";
  const cards = p.cards.filter((x) => x.unit === orgId);
  const tasks = cards.filter((x) => x.stage === "baseline").sort((a, b) => b.hoursSavedPerWeek - a.hoursSavedPerWeek || b.minutesPerWeek - a.minutesPerWeek);
  const after = cards.some((x) => x.stage === "end") ? "end" : cards.some((x) => x.stage === "followup") ? "followup" : null;
  const compare = after ? beforeAfter(tasks, cards.filter((x) => x.stage === after)) : [];

  const meta = [
    person.cohort,
    person.track ? `${c.level}: ${c.levels[person.track] ?? person.track}` : null,
    person.contactName ? `${c.contact}: ${person.contactName}${person.contactEmail ? ` (${person.contactEmail})` : ""}` : null,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-6">
      <SetCrumbs
        crumbs={[
          { label: p.name, href: `/programmes/${p.id}` },
          { label: person.name, href: `/programmes/${p.id}/${encodeURIComponent(orgId)}` },
        ]}
      />
      <PageHeader
        eyebrow={p.name}
        title={person.name}
        meta={meta.length ? meta.join(" · ") : undefined}
        actions={
          <span className="flex flex-wrap items-center gap-2">
            {p.example && <Badge>{t.programmes.example}</Badge>}
            <Badge className="gap-1.5">
              {DOT[state] && <span className="h-1.5 w-1.5 flex-none rounded-pill" style={{ background: DOT[state] }} aria-hidden="true" />}
              {d.states[state]}
            </Badge>
          </span>
        }
      />

      {!shared && (
        <AgentNote>
          <p className="text-ink-muted">{person.consent === "pending" ? c.pending : c.withdrawn}</p>
        </AgentNote>
      )}

      {shared && unit && !unit.baselineDone && (
        <AgentNote>
          <p className="text-ink-muted">{c.noBaseline}</p>
        </AgentNote>
      )}

      {shared && unit?.baselineDone && (
        <>
          <KpiRow
            label={person.name}
            items={[
              { label: d.savedKpi, value: duration(unit.savedMinutes, d, format), note: d.savedNote(duration(unit.expectedSavedPerWeek, d, format)), trend: unit.weeks.length > 1 ? unit.weeks.map((w) => w.minutes) : undefined, color: "var(--viz-value)" },
              { label: d.useCasesKpi, value: String(unit.useCases), note: d.taskCol + ": " + duration(unit.taskMinutesPerWeek, d, format) },
              { label: d.toolsKpi, value: String(new Set([...unit.tools.map((x) => x.name.toLowerCase()), ...unit.newTools.map((x) => x.toLowerCase())]).size), note: [...unit.tools.map((x) => x.name), ...unit.newTools].join(", ") || undefined },
              { label: d.progressNowCol, value: unit.latestProgress === null ? "–" : `${format.number(unit.latestProgress)}/5` },
            ]}
          />

          <Card className="flex flex-col gap-4 p-5 md:p-6">
            <div className="flex flex-col gap-1">
              <h2 className="text-card-title text-ink-strong">{d.progressTitle}</h2>
              <p className="text-meta text-ink-subtle">{c.weeksHelp}</p>
            </div>
            {unit.weeks.length === 0 ? (
              <p className="text-small text-ink-muted">{d.noPulse}</p>
            ) : (
              <>
                <WeekBars title={d.chartLabel} bars={weeks.map((period) => { const w = unit.weeks.find((x) => x.period === period); return { period, label: format.shortDate(period), value: duration(w?.minutes ?? 0, d, format), amount: w?.minutes ?? 0 }; })} />
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-small">
                    <thead className="text-meta text-ink-muted">
                      <tr className="border-b border-line">
                        <th scope="col" className="py-2 pr-3 font-medium">{d.weekCol}</th>
                        <th scope="col" className="px-3 py-2 font-medium">{c.toolsUsedCol}</th>
                        <th scope="col" className="px-3 py-2 text-right font-medium">{d.savedWeekCol}</th>
                        <th scope="col" className="px-3 py-2 text-right font-medium">{d.progressCol}</th>
                        <th scope="col" className="py-2 pl-3 font-medium">{c.learnedCol}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...unit.weeks].reverse().map((w) => (
                        <tr key={w.period} className="border-b border-line align-top last:border-b-0">
                          <th scope="row" className="py-2.5 pr-3 font-normal text-ink">{format.date(w.period)}</th>
                          <td className="px-3 py-2.5 text-ink">{Object.keys(w.tools).join(", ") || "–"}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{duration(w.minutes, d, format)}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{w.progress === null ? "–" : format.number(w.progress)}</td>
                          <td className="py-2.5 pl-3 text-ink-muted">{typeof w.learned === "number" ? c.learnedYes(w.learned, w.answers) : w.learned || "–"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Card>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
            <Card className="flex flex-col gap-3 p-5 md:p-6">
              <div className="flex flex-col gap-1">
                <h2 className="text-card-title text-ink-strong">{c.tools}</h2>
                <p className="text-meta text-ink-subtle">{c.toolsHelp}</p>
              </div>
              {unit.tools.length === 0 ? (
                <p className="text-small text-ink-muted">{c.noTools}</p>
              ) : (
                <ul className="flex flex-col">
                  {unit.tools.map((tool) => (
                    <li key={tool.name} className="flex flex-col gap-0.5 border-b border-line py-3 last:border-b-0">
                      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span className="text-small font-medium text-ink-strong">{tool.name}</span>
                        <span className="text-meta tabular-nums text-ink-muted">
                          {[tool.users !== null ? c.users(tool.users) : null, tool.minutesSavedPerWeek ? c.saves(duration(tool.minutesSavedPerWeek, d, format)) : null].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      {tool.usedFor.length > 0 && <span className="text-small text-ink">{tool.usedFor.join(" · ")}</span>}
                      {tool.value.length > 0 && <span className="text-meta text-ink-subtle">{tool.value.join(" · ")}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="flex flex-col gap-3 p-5 md:p-6">
              <div className="flex flex-col gap-1">
                <h2 className="text-card-title text-ink-strong">{c.tasks}</h2>
                <p className="text-meta text-ink-subtle">{c.tasksHelp}</p>
              </div>
              <ul className="flex flex-col">
                {tasks.map((task) => (
                  <li key={task.title} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-line py-3 last:border-b-0">
                    <span className="min-w-0 flex-1 text-small text-ink">{task.title}</span>
                    <span className="text-small tabular-nums text-ink-muted">{d.minutesPerWeek(duration(task.minutesPerWeek, d, format))}</span>
                    {task.hoursSavedPerWeek > 0 && <span className="basis-full text-meta text-ink-subtle">{c.expectedSave(duration(Math.round(task.hoursSavedPerWeek * 60), d, format))}</span>}
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          {compare.length > 0 && (
            <Card className="flex flex-col gap-3 p-5 md:p-6">
              <div className="flex flex-col gap-1">
                <h2 className="text-card-title text-ink-strong">{d.beforeAfter}</h2>
                <p className="text-meta text-ink-subtle">{d.beforeAfterHelp}</p>
              </div>
              <table className="w-full text-left text-small">
                <thead className="text-meta text-ink-muted">
                  <tr className="border-b border-line">
                    <th scope="col" className="py-2 font-medium">{d.task}</th>
                    <th scope="col" className="py-2 text-right font-medium">{d.before}</th>
                    <th scope="col" className="py-2 text-right font-medium">{d.after}</th>
                  </tr>
                </thead>
                <tbody>
                  {compare.map((r) => (
                    <tr key={r.title} className="h-9 border-b border-line last:border-b-0">
                      <th scope="row" className="font-normal text-ink">{r.title}</th>
                      <td className="text-right tabular-nums">{duration(r.before, d, format)}</td>
                      <td className="text-right tabular-nums">{r.after === null ? "–" : duration(r.after, d, format)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </>
      )}

      <Card className="flex flex-col gap-3 p-5 md:p-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-card-title text-ink-strong">{c.links}</h2>
          <p className="text-meta text-ink-subtle">{c.linksHelp}</p>
        </div>
        {person.openStage && <p className="text-small text-ink">{c.openConversation(d.stageNames[person.openStage.stage])}</p>}
        <ul className="flex flex-col">
          {person.links.map((link) => (
            <li key={link.url} className="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0">
              <span className="min-w-0 flex-1 truncate text-small text-ink">{link.team ?? person.name}</span>
              <CopyButton text={link.url} label={d.copy} copiedLabel={d.copied} failedLabel={d.copyFailed} />
            </li>
          ))}
          {person.inviteUrl && (
            <li className="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0">
              <span className="min-w-0 flex-1 truncate text-small text-ink-muted">{d.invite}</span>
              <CopyButton text={person.inviteUrl} label={d.copy} copiedLabel={d.copied} failedLabel={d.copyFailed} />
            </li>
          )}
        </ul>
        {invite && (
          <div className="flex flex-col gap-2 border-t border-line pt-3">
            <p className={`text-small ${invite === "expired" || invite === "soon" ? "text-signal-warn" : "text-ink-muted"}`}>
              {invite === "expired" || invite === "used" ? fi[invite] : fi[invite](format.date(person.invite!.expiresAt!.slice(0, 10)))}
              {invite !== "used" && person.invite?.email && <span className="text-ink-muted"> · {fi.onlyFor(person.invite.email)}</span>}
            </p>
            {invite !== "used" && p.role === "owner" && <ManageInvite programmeId={p.id} orgId={person.orgId} contactName={person.contactName} contactEmail={person.invite?.email ?? person.contactEmail} />}
          </div>
        )}
      </Card>
    </div>
  );
}
