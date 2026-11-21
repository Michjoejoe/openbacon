import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AgentNote, Badge, ButtonLink, KpiRow, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/guard";
import { getFormat, getT } from "@/lib/i18n/server";
import { CHALLENGE_KINDS, type ChallengeKind, type Fix } from "@/lib/interview/purposes";
import type { Theme } from "@/lib/mapping/baseline";
import { ACROSS_COMPANY } from "@/lib/mapping/catalogue";
import { getBaseline } from "@/lib/mapping/challenges";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).mapping.baseline.metaTitle };
}

// Same meaning colours as everywhere: a task is information, a process is friction (amber),
// coordination needs people to agree (purple).
const KIND_DOT: Record<ChallengeKind, string> = { task: "var(--viz-info)", process: "var(--viz-spend)", coordination: "var(--viz-decide)" };
const FIX_DOT: Record<Fix, string> = { ai: "var(--viz-value)", automation: "var(--viz-value)", process: "var(--viz-context)" };

const Dot = ({ color }: { color: string }) => <span className="h-1.5 w-1.5 flex-none rounded-pill" style={{ background: color }} aria-hidden="true" />;

// The baseline from a challenges round: what makes the work harder, by kind, between
// departments and by department. Only the AI lead sees it; results are by team, never by name.
export default async function BaselinePage() {
  await requireAdmin();
  const [view, all, fmt] = await Promise.all([getBaseline(), getT(), getFormat()]);
  if (!view) notFound();
  const t = all.mapping.baseline;
  const { baseline: b } = view;
  const h = (n: number) => fmt.number(Math.round(n * 10) / 10);
  const team = (name: string) => (name === ACROSS_COMPANY ? t.across : name);

  return (
    <main className="flex flex-col gap-8">
      <PageHeader
        eyebrow={
          <span className="flex items-center gap-2">
            {t.eyebrow}
            {view.usedExample && <Badge size="sm">{t.exampleBadge}</Badge>}
          </span>
        }
        title={t.title}
        meta={t.meta(b.responses, view.deadline ? fmt.longDate(view.deadline) : null)}
      />

      {!b.open ? (
        <AgentNote>
          <p className="font-medium text-ink-strong">{t.closedTitle(b.minGroupSize)}</p>
          <p className="text-ink-muted">{t.closedBody(b.responses)}</p>
        </AgentNote>
      ) : (
        <>
          <KpiRow
            label={t.keyFigures}
            items={[
              { value: fmt.number(b.totals.themes), label: t.themes, note: t.themesNote(b.totals.mentions) },
              { value: h(b.totals.hoursPerWeek), label: t.hours, note: t.hoursNote },
              { value: fmt.number(b.totals.fixable.mentions), label: t.fixable, note: t.hoursAWeek(h(b.totals.fixable.hoursPerWeek)) },
              { value: fmt.number(b.totals.process.mentions), label: t.process, note: t.hoursAWeek(h(b.totals.process.hoursPerWeek)) },
            ]}
          />

          {/* By kind: the three ways work gets harder, with the challenges mentioned most. */}
          <section aria-labelledby="by-kind" className="flex flex-col gap-3">
            <h2 id="by-kind" className="text-card-title text-ink-strong">
              {t.byKindTitle}
            </h2>
            <div className="grid gap-3 lg:grid-cols-3">
              {CHALLENGE_KINDS.map((kind) => {
                const k = b.byKind[kind];
                return (
                  <section key={kind} aria-label={t.kinds[kind].title} className="glass flex flex-col gap-3 rounded-2xl bg-surface-100 p-5 shadow-ring-1">
                    <div className="flex flex-col gap-1 border-b border-line pb-3">
                      <span className="flex items-center gap-2 text-card-title text-ink-strong">
                        <Dot color={KIND_DOT[kind]} />
                        {t.kinds[kind].title}
                      </span>
                      <span className="text-meta text-ink-muted">{t.kinds[kind].text}</span>
                      <span className="text-meta tabular-nums text-ink-soft">
                        {t.mentioned(k.mentions)} · {t.hoursAWeek(h(k.hoursPerWeek))}
                      </span>
                    </div>
                    {k.themes.length ? (
                      <ol className="flex flex-col">
                        {k.themes.map((theme) => (
                          <ThemeRow key={theme.title} theme={theme} t={t} h={h} team={team} />
                        ))}
                      </ol>
                    ) : (
                      <p className="text-small text-ink-muted">{t.noThemes}</p>
                    )}
                  </section>
                );
              })}
            </div>
          </section>

          <div className="grid gap-3 lg:grid-cols-2">
            {/* Handoffs: where work crosses departments and gets stuck. */}
            <section aria-labelledby="handoffs" className="glass flex flex-col gap-3 rounded-2xl bg-surface-100 p-5 shadow-ring-1">
              <div className="flex flex-col gap-0.5 border-b border-line pb-3">
                <h2 id="handoffs" className="text-card-title text-ink-strong">
                  {t.handoffsTitle}
                </h2>
                <p className="text-meta text-ink-muted">{t.handoffsLead}</p>
              </div>
              {b.handoffs.length ? (
                <ol className="flex flex-col gap-3">
                  {b.handoffs.map((hand) => {
                    const top = b.handoffs[0].mentions || 1;
                    return (
                      <li key={hand.teams.join("|")} className="flex flex-col gap-1.5">
                        <span className="flex items-baseline justify-between gap-3 text-small">
                          <span className="font-medium text-ink-strong">
                            {team(hand.teams[0])} <span aria-hidden="true" className="text-ink-subtle">↔</span>
                            <span className="sr-only">,</span> {team(hand.teams[1])}
                          </span>
                          <span className="flex-none tabular-nums text-ink-muted">
                            {t.mentioned(hand.mentions)} · {h(hand.hoursPerWeek)} {t.perWeek}
                          </span>
                        </span>
                        <span className="block h-1.5 overflow-hidden rounded-pill bg-fill-active" aria-hidden="true">
                          <span className="block h-full rounded-pill" style={{ width: `${Math.max(6, (hand.mentions / top) * 100)}%`, background: "var(--viz-decide)" }} />
                        </span>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="text-small text-ink-muted">{t.noHandoffs}</p>
              )}
            </section>

            {/* By department. Small departments are pooled, so no one can be recognised. */}
            <section aria-labelledby="by-team" className="glass flex flex-col gap-3 overflow-x-auto rounded-2xl bg-surface-100 p-5 shadow-ring-1">
              <h2 id="by-team" className="border-b border-line pb-3 text-card-title text-ink-strong">
                {t.teamsTitle}
              </h2>
              <table className="w-full min-w-[420px] border-collapse text-small tabular-nums">
                <thead>
                  <tr className="text-left text-meta text-ink-muted">
                    <th className="py-1.5 pr-2 font-medium">{t.columns.team}</th>
                    <th className="px-2 py-1.5 text-right font-medium">{t.columns.answers}</th>
                    <th className="px-2 py-1.5 text-right font-medium">{t.columns.challenges}</th>
                    <th className="px-2 py-1.5 text-right font-medium">{t.columns.hours}</th>
                    <th className="py-1.5 pl-2 font-medium">{t.columns.top}</th>
                  </tr>
                </thead>
                <tbody>
                  {b.teams.map((row) => (
                    <tr key={row.name} className="h-9 border-t border-line">
                      <td className="pr-2 font-medium text-ink-strong">{team(row.name)}</td>
                      <td className="px-2 text-right text-ink-soft">{fmt.number(row.responses)}</td>
                      <td className="px-2 text-right text-ink-soft">{fmt.number(row.mentions)}</td>
                      <td className="px-2 text-right text-ink-soft">{h(row.hoursPerWeek)}</td>
                      <td className="pl-2">
                        {row.topKind && (
                          <span className="inline-flex items-center gap-1.5 text-ink-soft">
                            <Dot color={KIND_DOT[row.topKind]} />
                            {t.kinds[row.topKind].title}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>

          <AgentNote actions={<ButtonLink href="/ideas">{t.seeUseCases}</ButtonLink>}>
            <p className="text-ink">{t.nextNote}</p>
          </AgentNote>
        </>
      )}
    </main>
  );
}

type T = Awaited<ReturnType<typeof getT>>["mapping"]["baseline"];

function ThemeRow({ theme, t, h, team }: { theme: Theme; t: T; h: (n: number) => string; team: (name: string) => string }) {
  return (
    <li className="flex flex-col gap-1 border-t border-line py-2.5 first:border-t-0 first:pt-0">
      <span className="flex items-start justify-between gap-3">
        <span className="text-small font-medium leading-snug text-ink-strong">{theme.title}</span>
        <span className="flex-none text-meta tabular-nums text-ink-soft">
          {h(theme.hoursPerWeek)} {t.perWeek}
        </span>
      </span>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-ink-muted">
        <span>{t.mentioned(theme.mentions)}</span>
        <span aria-hidden="true">·</span>
        <span>{theme.teams.map(team).join(", ")}</span>
        {theme.fix && (
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-fill-active px-2 py-0.5 font-medium text-ink-soft">
            <Dot color={FIX_DOT[theme.fix]} />
            {t.fixes[theme.fix]}
          </span>
        )}
      </span>
    </li>
  );
}
