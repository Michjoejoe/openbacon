"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deadlineFrom, mappingEmail } from "@/lib/mapping/email";
import { DEFAULT_PURPOSE, PURPOSES, questionFor, type Purpose } from "@/lib/interview/purposes";
import { ROUND_DAYS, type MappingProgress, type MappingRound } from "@/lib/mapping/types";
import { useFormat, useT } from "@/lib/i18n/client";
import { useStartPlan, markDone } from "@/lib/start-plan";
import { CopyButton } from "../copy-button";
import { GlyphTile, type Glyph } from "../module-tile";
import { AgentNote, Badge, Button, ButtonLink, EditIcon, PageHeader, type Tint } from "../ui";

const FIELD =
  "h-11 w-full rounded-lg border border-line-control bg-surface-200 text-body font-normal text-ink-strong outline-none focus:border-ink-strong";

// The purpose's icon and colour follow the same meanings as everywhere else.
const PURPOSE_LOOK: Record<Purpose, { glyph: Glyph; tint: Tint }> = {
  ai_use_cases: { glyph: "ideas", tint: "docs" },
  challenges: { glyph: "listen", tint: "chat" },
};

export function StartMapping({ teams, language }: { teams: string[]; language: string }) {
  const t = useT().mapping.start;
  const router = useRouter();
  const plan = useStartPlan();
  const [purpose, setPurpose] = useState<Purpose>(DEFAULT_PURPOSE);
  const [question, setQuestion] = useState(questionFor(DEFAULT_PURPOSE, language));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const departments = plan.departments?.length ? plan.departments : teams.map((name) => ({ name, people: null }));
  const [deadline, setDeadline] = useState(() => deadlineFrom(new Date(), ROUND_DAYS));
  const tomorrow = deadlineFrom(new Date(), 1);

  // A new purpose brings its own question, unless the AI lead already wrote their own.
  function choose(next: Purpose) {
    if (question === questionFor(purpose, language)) setQuestion(questionFor(next, language));
    setPurpose(next);
  }

  async function start() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/mapping/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ purpose, question, deadline, departments, industry: plan.company?.industry ?? null }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      const data = await res?.json().catch(() => null);
      setError(data?.error ?? t.failed);
      return;
    }
    markDone("interviews");
    router.replace("/mapping");
    router.refresh();
  }

  return (
    <main className="mx-auto flex w-full max-w-[760px] flex-col gap-8">
      <PageHeader title={t.title} meta={t.intro} />

      {/* 1. The purpose decides the question, how Bacon follows up and what comes out. */}
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 flex items-center gap-2.5 text-card-title text-ink-strong">
          <StepNumber n={1} />
          {t.purposeTitle}
        </legend>
        <div className="grid gap-3 md:grid-cols-2">
          {PURPOSES.map((id) => {
            const on = purpose === id;
            const p = t.purposes[id];
            return (
              <label
                key={id}
                className={`glass relative flex cursor-pointer flex-col gap-3 rounded-2xl bg-surface-100 p-5 transition-shadow ${
                  on ? "shadow-[inset_0_0_0_2px_var(--ink-strong)]" : "shadow-ring-1 hover:shadow-ring-3"
                } has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]`}
              >
                <input type="radio" name="purpose" value={id} checked={on} onChange={() => choose(id)} className="sr-only" />
                <span className="flex items-start justify-between gap-3">
                  <GlyphTile glyph={PURPOSE_LOOK[id].glyph} tint={PURPOSE_LOOK[id].tint} size="lg" />
                  <span
                    aria-hidden="true"
                    className={`flex h-6 w-6 items-center justify-center rounded-pill ${on ? "bg-primary text-primary-ink" : "shadow-ring-2"}`}
                  >
                    {on && (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    )}
                  </span>
                </span>
                <span className="flex flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2 text-card-title text-ink-strong">
                    {p.title}
                    {id === DEFAULT_PURPOSE && <Badge size="sm">{t.standard}</Badge>}
                  </span>
                  <span className="text-small text-ink-muted">{p.text}</span>
                </span>
                <span className="mt-auto border-t border-line pt-3 text-meta text-ink-soft">{p.get}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* 2. The question, the deadline and the departments. */}
      <section aria-labelledby="setup-title" className="flex flex-col gap-3">
        <h2 id="setup-title" className="flex items-center gap-2.5 text-card-title text-ink-strong">
          <StepNumber n={2} />
          {t.setupTitle}
        </h2>
        <div className="glass flex flex-col gap-4 rounded-2xl bg-surface-100 p-5 shadow-ring-1">
          <label className="flex flex-col gap-1.5 text-small font-medium text-ink-strong">
            {t.question}
            <span className="relative block">
              <input value={question} maxLength={200} onChange={(e) => setQuestion(e.target.value)} className={`${FIELD} pl-3 pr-10`} />
              <EditIcon />
            </span>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-small font-medium text-ink-strong">
              {t.closes}
              <input type="date" value={deadline} min={tomorrow} onChange={(e) => setDeadline(e.target.value)} className={`${FIELD} px-3`} />
            </label>
            <div className="flex flex-col gap-1.5 text-small font-medium text-ink-strong">
              {t.departments}
              <Link href="/settings#organisation" className={`${FIELD} relative flex items-center pl-3 pr-10 no-underline hover:border-ink-strong`}>
                {t.departmentCount(departments.length)}
                <EditIcon />
              </Link>
            </div>
          </div>
          {error && (
            <p role="alert" className="rounded-lg bg-signal-danger-bg px-4 py-3 text-body text-signal-danger">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-4 border-t border-line pt-4">
            <Button onClick={start} disabled={busy || !question.trim() || !deadline || !departments.length}>
              {busy ? t.starting : t.startMapping}
            </Button>
            <a href={`/i/preview?purpose=${purpose}`} target="_blank" rel="noopener" className="inline-flex min-h-control items-center text-small font-medium text-ink underline underline-offset-4">
              {t.preview}
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}

function StepNumber({ n }: { n: number }) {
  return (
    <span aria-hidden="true" className="flex h-7 w-7 flex-none items-center justify-center rounded-pill bg-fill-active text-meta font-semibold text-ink-strong">
      {n}
    </span>
  );
}

export function MappingRunning({
  round,
  url,
  progress,
  orgName,
  language,
  qrSvg,
}: {
  round: MappingRound;
  url: string;
  progress: MappingProgress;
  orgName: string;
  language: string;
  qrSvg: string;
}) {
  const all = useT().mapping;
  const t = all.running;
  const format = useFormat();
  const plan = useStartPlan();
  const initial = mappingEmail({ orgName: orgName || plan.company?.name || "", url, deadline: round.deadline, language, purpose: round.purpose, question: round.question });
  const [body, setBody] = useState(initial.body);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function publish() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/mapping/publish", { method: "POST" }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError(t.failed);
      return;
    }
    setConfirming(false);
    router.refresh();
  }

  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-col gap-6">
      <div className="flex flex-col gap-2">
        <span className="flex items-center gap-2">
          <Badge size="sm" className="gap-1.5">
            <span className="h-1.5 w-1.5 rounded-pill" style={{ background: round.purpose === "challenges" ? "var(--viz-decide)" : "var(--viz-value)" }} aria-hidden="true" />
            {all.start.purposes[round.purpose].title}
          </Badge>
        </span>
        <h1 className="text-page-title text-ink-strong">{t.title}</h1>
        <p className="text-body text-ink-muted">{t.progress(progress.responses, progress.people || null, format.longDate(round.deadline))}</p>
      </div>

      {/* A challenges round has its own result: the baseline. */}
      {round.purpose === "challenges" && (
        <AgentNote actions={<ButtonLink href="/mapping/challenges">{t.seeBaseline}</ButtonLink>}>
          <p className="font-medium text-ink-strong">{t.baselineTitle}</p>
          <p className="text-ink-muted">{t.baselineBody}</p>
        </AgentNote>
      )}

      <section className="flex flex-col gap-3 glass rounded-2xl bg-surface-100 p-5 shadow-ring-1">
        <h2 className="text-card-title text-ink-strong">{t.sendTitle}</h2>
        <p className="text-body font-medium">{initial.subject}</p>
        <label className="flex flex-col gap-1.5 text-meta font-medium text-ink-muted">
          {t.emailText}
          <span className="relative block">
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={14}
              className="w-full rounded-lg border border-line-control bg-surface-200 py-3 pl-3 pr-10 text-body leading-snug text-ink-strong outline-none focus:border-ink-strong"
            />
            <EditIcon />
          </span>
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <CopyButton text={`${initial.subject}\n\n${body}`} label={t.copyEmail} copiedLabel={t.copied} failedLabel={t.copyFailed} />
        </div>
      </section>

      <section className="flex flex-col gap-4 glass rounded-2xl bg-surface-100 p-5 shadow-ring-1 sm:flex-row sm:items-center">
        {/* Generated on the server from our own URL. */}
        <div className="h-[132px] w-[132px] flex-none rounded-lg bg-surface-100 p-2" role="img" aria-label={t.qrLabel} dangerouslySetInnerHTML={{ __html: qrSvg }} />
        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="text-card-title text-ink-strong">{t.shareTitle}</h2>
          <p className="text-body text-ink-muted">{t.shareBody}</p>
          <code className="break-all text-meta">{url}</code>
          <CopyButton text={url} label={t.copyLink} copiedLabel={t.copied} failedLabel={t.copyFailed} className="self-start" />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-card-title text-ink-strong">{t.byDepartment}</h2>
        <ul className="flex flex-col divide-y divide-line">
          {progress.teams.map((team) => (
            <li key={team.name} className="flex items-center justify-between gap-3 py-2.5 text-body">
              <span>{team.name}</span>
              <span className="text-ink-muted">
                {team.responses}
                {team.people ? t.teamOf(team.people) : ""}
                {team.responses < progress.minGroupSize ? t.showsFrom(progress.minGroupSize) : ""}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3 glass rounded-2xl bg-surface-100 p-5 shadow-ring-1">
        {round.published ? (
          <>
            <h2 className="text-card-title text-ink-strong">{t.sharedTitle}</h2>
            <p className="text-body text-ink-muted">{t.sharedBody}</p>
            <ButtonLink href="/mapping?new" className="self-start">
              {t.startNew}
            </ButtonLink>
          </>
        ) : (
          <>
            <h2 className="text-card-title text-ink-strong">{t.publishTitle}</h2>
            <p className="text-body text-ink-muted">{t.publishBody}</p>
            {error && (
              <p role="alert" className="rounded-lg bg-signal-danger-bg px-4 py-3 text-body text-signal-danger">
                {error}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              {confirming ? (
                <>
                  <Button disabled={busy} onClick={publish}>
                    {busy ? t.publishing : t.confirmPublish}
                  </Button>
                  <button type="button" onClick={() => setConfirming(false)} className="min-h-control cursor-pointer text-small font-medium underline">
                    {t.notYet}
                  </button>
                </>
              ) : (
                <>
                  <Button onClick={() => setConfirming(true)}>{t.publish}</Button>
                  <ButtonLink href="/ideas" variant="secondary">
                    {t.checkUseCases}
                  </ButtonLink>
                  {!round.open && (
                    <ButtonLink href="/mapping?new" variant="secondary">
                      {t.startNew}
                    </ButtonLink>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
