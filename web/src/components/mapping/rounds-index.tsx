"use client";

import Link from "next/link";
import { useFormat, useT } from "@/lib/i18n/client";
import type { RoundSummary } from "@/lib/mapping/round";
import { roundLabels, roundState } from "@/lib/mapping/round-labels";
import { GlyphTile, type Glyph } from "../module-tile";
import { Badge, ButtonLink, PageHeader } from "../ui";

// Interviews: where to start a round, and every round the organisation has run, newest first.
// The latest round leads with its next step; each round opens its own page.

const DOT = { open: "var(--viz-info)", shared: "var(--viz-value)", closed: "var(--viz-context)" } as const;


export function RoundsIndex({ rounds, people, programmesHint }: { rounds: RoundSummary[]; people: number | null; programmesHint: boolean }) {
  const all = useT().mapping;
  const t = all.index;
  const h = all.history;
  const format = useFormat();
  const labels = roundLabels(rounds, { round: h.round, followUpN: t.followUpN });
  const latest = rounds[0];
  const open = rounds.some((r) => r.open);
  const lastClosed = rounds.find((r) => !r.open);

  return (
    <main className="mx-auto flex w-full max-w-[760px] flex-col gap-8">
      <PageHeader title={t.title} meta={t.intro} />

      {/* Start: a follow-up on the latest closed round, or a new round. One round at a time. */}
      <section aria-labelledby="start-title" className="flex flex-col gap-3">
        <h2 id="start-title" className="text-card-title text-ink-strong">
          {t.startTitle}
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          <StartCard
            href="/mapping?follow"
            glyph="report"
            tint="docs"
            title={t.followUpTitle}
            text={lastClosed ? t.followUpText(format.longDate(lastClosed.startedOn)) : t.followUpLocked}
            disabled={open || !lastClosed}
          />
          <StartCard href="/mapping?new" glyph="listen" tint="mail" title={t.newTitle} text={t.newText} disabled={open} />
        </div>
        {open && <p className="text-small text-ink-muted">{t.oneAtATime}</p>}
      </section>

      <section aria-labelledby="rounds-title" className="flex flex-col gap-3">
        <h2 id="rounds-title" className="text-card-title text-ink-strong">
          {t.roundsTitle}
        </h2>
        <ul className="flex flex-col gap-3">
          {rounds.map((r) => {
            const state = roundState(r);
            const isLatest = r.token === latest?.token;
            const share = isLatest && people ? Math.min(1, r.responses / people) : null;
            return (
              <li key={r.token} className={`glass flex flex-col gap-3 rounded-2xl bg-surface-100 p-5 ${isLatest ? "shadow-ring-2" : "shadow-ring-1"}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-2">
                      {isLatest && <Badge size="sm">{t.now}</Badge>}
                      <Badge size="sm" className="gap-1.5">
                        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-pill" style={{ background: DOT[state] }} />
                        {h[state]}
                      </Badge>
                      <span className="text-meta text-ink-muted">{all.start.purposes[r.purpose].title}</span>
                    </span>
                    <Link href={`/mapping/rounds/${r.token}`} className="text-card-title text-ink-strong no-underline hover:underline">
                      {labels.get(r.token)}
                    </Link>
                    <span className="text-meta text-ink-muted">
                      {format.longDate(r.startedOn)} · {r.open ? t.closesOn(format.longDate(r.deadline)) : t.closedOn(format.longDate(r.deadline))}
                    </span>
                  </div>
                  {isLatest ? (
                    <ButtonLink href={`/mapping/rounds/${r.token}`}>{r.open ? t.follow : r.published ? t.open : t.checkAndShare}</ButtonLink>
                  ) : (
                    <ButtonLink href={`/mapping/rounds/${r.token}`} variant="secondary">
                      {t.open}
                    </ButtonLink>
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-small tabular-nums text-ink">{t.answeredOf(r.responses, isLatest ? people : null)}</span>
                  {share !== null && (
                    <span className="h-1.5 w-full overflow-hidden rounded-pill bg-fill-active" aria-hidden="true">
                      <span className="block h-full rounded-pill bg-primary" style={{ width: `${share * 100}%` }} />
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {programmesHint && (
        <p className="text-small text-ink-muted">
          {h.programmesHint}{" "}
          <Link href="/programmes" className="font-medium text-ink underline underline-offset-4">
            {h.programmesLink}
          </Link>
        </p>
      )}
    </main>
  );
}

function StartCard({ href, glyph, tint, title, text, disabled }: { href: string; glyph: Glyph; tint: "docs" | "mail"; title: string; text: string; disabled: boolean }) {
  const body = (
    <>
      <GlyphTile glyph={glyph} tint={tint} size="lg" />
      <span className="flex flex-col gap-1">
        <span className="text-card-title text-ink-strong">{title}</span>
        <span className="text-small text-ink-muted">{text}</span>
      </span>
    </>
  );
  const cls = "glass flex flex-col gap-3 rounded-2xl bg-surface-100 p-5 shadow-ring-1";
  if (disabled) {
    return (
      <div aria-disabled="true" className={`${cls} opacity-50`}>
        {body}
      </div>
    );
  }
  return (
    <Link href={href} className={`${cls} text-ink no-underline transition-shadow hover:shadow-ring-3`}>
      {body}
    </Link>
  );
}
