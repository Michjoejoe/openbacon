import Link from "next/link";
import { getFormat, getLocale, getT } from "@/lib/i18n/server";
import type { MappingProgress, MappingRound } from "@/lib/mapping/types";
import type { PilotSummary } from "@/lib/mapping/pilots";
import { nextStep } from "@/lib/overview";
import { rankUseCases, whyFirst } from "@/lib/priority";
import type { UseCase } from "@/lib/types";
import { AgentNote, Badge, ButtonLink, Card, KpiRow, ListRow, PageHeader } from "../ui";

const daysUntil = (iso: string, today: string) => Math.round((Date.parse(`${iso}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000);

/**
 * A real organisation's Overview: the one next step, how the mapping is going per department,
 * the use cases to do first, and the pilots. Everything is per team, never per person.
 */
export async function OwnOverview({
  orgName,
  isAdmin,
  current,
  useCases,
  pilots,
  today,
}: {
  orgName: string;
  isAdmin: boolean;
  current: { round: MappingRound; progress: MappingProgress } | null;
  useCases: UseCase[];
  pilots: PilotSummary[];
  today: string;
}) {
  const [locale, all, f] = await Promise.all([getLocale(), getT(), getFormat()]);
  const t = all.overview.own;
  const day = (iso: string) => f.longDate(iso);
  const ranked = rankUseCases(useCases, [], locale).slice(0, 3).map((r) => r.useCase);
  // Until people have answered, the catalogue holds Bacon's suggestions. Show those, and say so.
  const suggested = ranked.length === 0;
  const top = suggested
    ? useCases.filter((u) => u.status === "new").sort((a, b) => b.estHoursPerYear - a.estHoursPerYear).slice(0, 3)
    : ranked;
  const progress = current?.progress;
  const step = nextStep({
    today,
    round: current
      ? { ...current.round, responses: progress!.responses, people: progress!.people, minGroupSize: progress!.minGroupSize, teams: progress!.teams }
      : null,
    top: top.map((u) => ({ id: u.id, title: u.title, hasBrief: !!u.hasBrief, status: u.status })),
    pilots: pilots.map((p) => ({ useCaseId: p.useCaseId, title: p.title, evaluate: p.evaluate })),
  }, locale);


  return (
    <main className="flex flex-col gap-10">
      <PageHeader title={all.overview.title(orgName)} meta={t.meta} />

      {/* 1. The one thing to do now. */}
      {isAdmin && (
        <section aria-labelledby="next-step">
          <AgentNote actions={<ButtonLink href={step.href}>{step.action}</ButtonLink>}>
            <span className="text-meta text-ink-subtle">{t.nextStep}</span>
            <h2 id="next-step" className="mt-1 text-card-title text-ink-strong">
              {step.title}
            </h2>
            <p className="mt-1 max-w-[620px] text-small text-ink-muted">{step.detail}</p>
          </AgentNote>
        </section>
      )}

      {progress && current && (
        <KpiRow
          items={[
            {
              value: progress.people ? t.answeredOf(progress.responses, progress.people) : progress.responses,
              label: t.answered,
              note: current.round.open ? t.mappingCloses(day(current.round.deadline)) : t.mappingClosed,
            },
            { value: useCases.length, label: t.useCases, note: suggested ? t.suggestionsNote : t.namedNote },
            { value: pilots.length, label: t.pilotsRunning, note: pilots.length ? t.pilotsNote : t.pilotsEmptyNote },
          ]}
          label={all.overview.dashboard.keyFigures}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 2. Answers per department, so it's clear where the mapping needs a push. */}
        {progress && current && (
          <Card aria-labelledby="by-team" className="flex flex-col gap-4 p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="by-team" className="text-card-title">
                {t.byTeam}
              </h2>
              <span className="text-meta text-muted">
                {current.round.open ? t.closes(day(current.round.deadline)) : current.round.published ? t.shared : t.closed}
              </span>
            </div>
            <ul className="flex flex-col gap-3.5">
              {progress.teams.map((team) => {
                const target = Math.max(team.people ?? 0, progress.minGroupSize, 1);
                const share = Math.min(1, team.responses / target);
                const threshold = Math.min(1, progress.minGroupSize / target);
                const enough = team.responses >= progress.minGroupSize;
                return (
                  <li key={team.name} className="flex flex-col gap-1.5">
                    <div className="flex items-baseline justify-between gap-3 text-small">
                      <span className="font-medium">{team.name}</span>
                      <span className="tabular-nums text-muted">
                        {t.teamCount(team.responses, team.people)}
                        {!enough && ` · ${t.showsFrom(progress.minGroupSize)}`}
                      </span>
                    </div>
                    <div className="relative h-2 rounded-pill bg-surface" aria-hidden="true">
                      <div className={`h-full rounded-pill ${enough ? "bg-primary" : "bg-[var(--viz-context)]"}`} style={{ width: `${share * 100}%` }} />
                      {!enough && <span className="absolute -top-1 -bottom-1 w-px bg-primary" style={{ left: `${threshold * 100}%` }} />}
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="text-caption text-muted">{t.groupNote(progress.minGroupSize)}</p>
          </Card>
        )}

        {/* 3. What to do first, each with its next action. */}
        <Card aria-labelledby="top-cases" className="flex flex-col gap-2 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="top-cases" className="text-card-title">
              {suggested ? t.suggestedTitle : t.startWith}
            </h2>
            <Link href="/ideas" className="text-meta font-medium underline underline-offset-2">
              {t.allUseCases}
            </Link>
          </div>
          {suggested && <p className="text-meta text-muted">{t.suggestedNote}</p>}
          {top.length === 0 ? (
            <p className="py-3 text-small text-muted">{t.noUseCases}</p>
          ) : (
            <ol className="flex flex-col">
              {top.map((u, i) => (
                <li key={u.id} className="flex items-center gap-3 border-b border-divider py-3.5 last:border-b-0">
                  <span className="flex h-7 w-7 flex-none items-center justify-center rounded-sm bg-active text-meta font-semibold" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <Link href={`/ideas/${u.id}`} className="truncate text-body font-medium text-ink no-underline hover:underline">
                      {u.title}
                    </Link>
                    <span className="truncate text-meta text-muted">
                      {suggested ? t.typical(u.team, f.number(u.estHoursPerYear)) : whyFirst(u, locale)}
                    </span>
                  </span>
                  {isAdmin && (
                    <ButtonLink href={`/ideas/${u.id}`} variant="secondary" className="flex-none">
                      {u.hasBrief ? t.startPilot : t.writeBrief}
                    </ButtonLink>
                  )}
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      {/* 4. Pilots, with the date that matters. */}
      <section aria-labelledby="pilots" className="flex flex-col gap-2">
        <h2 id="pilots" className="text-card-title">
          {t.pilots}
        </h2>
        {pilots.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line-strong px-4 py-4 text-small text-muted">
            {t.noPilots}
          </p>
        ) : (
          <ul className="flex flex-col">
            {pilots.map((p) => {
              const left = p.evaluate ? daysUntil(p.evaluate, today) : null;
              const metric = p.successMetric ? t.worksIf(p.successMetric.charAt(0).toLowerCase() + p.successMetric.slice(1)) : null;
              return (
                <ListRow
                  key={p.useCaseId}
                  href={`/ideas/${p.useCaseId}`}
                  title={p.title}
                  meta={[t.owner(p.owner ?? all.common.notSet), metric].filter(Boolean).join(" · ")}
                  end={
                    left !== null && (
                      <Badge tone={left <= 7 ? "warn" : "neutral"}>
                        {left < 0 ? t.evaluateNow : left === 0 ? t.evaluateToday : t.evaluateIn(left)}
                      </Badge>
                    )
                  }
                />
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
