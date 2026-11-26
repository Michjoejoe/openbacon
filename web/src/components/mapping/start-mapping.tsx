"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { deadlineFrom, mappingEmail } from "@/lib/mapping/email";
import { CONTEXT_CHARS, DEFAULT_MINUTES, DEPTHS, FOCUS_CHARS, GOAL_CHARS, GOOD_CHARS, LENGTHS, MAX_FOCUS, standardPoints, suggestFocus, suggestGoal, tooDeep, type Depth, type Minutes, type Point } from "@/lib/interview/plan";
import { DEFAULT_PURPOSE, PURPOSES, questionFor, type Purpose } from "@/lib/interview/purposes";
import { ROUND_DAYS, type MappingProgress, type MappingRound } from "@/lib/mapping/types";
import type { Comparison } from "@/lib/mapping/compare";
import { SetCrumbs } from "../crumbs";
import { BackToRounds } from "./round-nav";
import type { PointAnswers } from "@/lib/mapping/point-answers-build";
import { testPlan, type TestResult } from "@/app/(app)/mapping/actions";
import { useFormat, useT } from "@/lib/i18n/client";
import { useStartPlan, markDone } from "@/lib/start-plan";
import { CopyButton } from "../copy-button";
import { GlyphTile, type Glyph } from "../module-tile";
import { AgentNote, Badge, Button, ButtonLink, Chip, EditIcon, KpiRow, PageHeader, type Tint } from "../ui";

const FIELD =
  "h-11 w-full rounded-lg border border-line-control bg-surface-200 text-body font-normal text-ink-strong outline-none focus:border-ink-strong";

// The purpose's icon and colour follow the same meanings as everywhere else.
const PURPOSE_LOOK: Record<Purpose, { glyph: Glyph; tint: Tint }> = {
  ai_use_cases: { glyph: "ideas", tint: "docs" },
  challenges: { glyph: "listen", tint: "chat" },
};

type Baseline = Pick<MappingRound, "purpose" | "question" | "minutes" | "points" | "goal" | "context">;

export function StartMapping({
  teams,
  language,
  tools,
  baseline,
  canTest = false,
  footer,
  hasRounds = false,
}: {
  teams: string[];
  language: string;
  tools: { name: string; users: number }[];
  baseline?: Baseline | null;
  // True when the server can reach Claude: then the AI lead can test the plan on test employees.
  canTest?: boolean;
  // The round history, under the set-up.
  footer?: React.ReactNode;
  // When earlier rounds exist: a way back to them, and the page named in the breadcrumbs.
  hasRounds?: boolean;
}) {
  const all = useT().mapping;
  const t = all.start;
  const router = useRouter();
  const plan = useStartPlan();
  const [purpose, setPurpose] = useState<Purpose>(baseline?.purpose ?? DEFAULT_PURPOSE);
  const [question, setQuestion] = useState(baseline?.question ?? questionFor(DEFAULT_PURPOSE, language));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const departments = plan.departments?.length ? plan.departments : teams.map((name) => ({ name, people: null }));
  const [deadline, setDeadline] = useState(() => deadlineFrom(new Date(), ROUND_DAYS));
  const tomorrow = deadlineFrom(new Date(), 1);

  // Bacon's plan: what the answers are for, the length, the standard points' depth, the AI lead's
  // own points (Bacon's proposals until they change them) and background. A follow-up keeps its
  // baseline's goal, length and points, and can only add new points.
  const industry = plan.company?.industry ?? null;
  const suggest = (p: Purpose) => (baseline ? [] : suggestFocus({ purpose: p, language, industry, departments: departments.map((d) => d.name), tools }));
  const locked = baseline?.points ?? [];
  const lockedOwn = locked.filter((p) => !p.standard).length;
  const [goal, setGoal] = useState(baseline?.goal ?? suggestGoal(baseline?.purpose ?? DEFAULT_PURPOSE, language));
  const [goalTouched, setGoalTouched] = useState(false);
  const [minutes, setMinutes] = useState<Minutes>(baseline?.minutes ?? DEFAULT_MINUTES);
  const [standardDepths, setStandardDepths] = useState<Depth[]>(() => standardPoints(baseline?.purpose ?? DEFAULT_PURPOSE, language).map((p) => p.depth));
  const [own, setOwn] = useState<Point[]>(() => suggest(baseline?.purpose ?? DEFAULT_PURPOSE));
  const [touched, setTouched] = useState(false);
  const [goodOpen, setGoodOpen] = useState<number[]>([]);
  const [draft, setDraft] = useState("");
  const [context, setContext] = useState(baseline?.context ?? "");
  const [showContext, setShowContext] = useState(!!baseline?.context);
  const room = MAX_FOCUS - lockedOwn - own.length;
  const departmentKey = departments.map((d) => d.name).join("|");

  // The start plan loads from the browser after the first render: refresh the proposals once it
  // has, as long as the AI lead hasn't changed them yet.
  useEffect(() => {
    if (!touched) setOwn(suggest(purpose));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [industry, departmentKey, tools.length]);

  const sources = [
    tools.length && purpose === "ai_use_cases" ? t.sourceTools : null,
    industry ? t.sourceIndustry : null,
    purpose === "challenges" && departments.length > 1 ? t.sourceDepartments : null,
  ].filter((x): x is string => !!x);
  const sourceText = sources.length > 1 ? `${sources.slice(0, -1).join(", ")} ${t.and} ${sources[sources.length - 1]}` : (sources[0] ?? "");

  // A new purpose brings its own question, goal, depths and proposals, unless the AI lead already changed them.
  function choose(next: Purpose) {
    if (question === questionFor(purpose, language)) setQuestion(questionFor(next, language));
    if (!goalTouched) setGoal(suggestGoal(next, language));
    setStandardDepths(standardPoints(next, language).map((p) => p.depth));
    if (!touched) setOwn(suggest(next));
    setPurpose(next);
  }

  function changeOwn(next: Point[]) {
    setTouched(true);
    setOwn(next);
  }
  const editOwn = (i: number, change: Partial<Point>) => changeOwn(own.map((p, j) => (j === i ? { ...p, ...change } : p)));

  function addPoint() {
    const text = draft.replace(/\s+/g, " ").trim().slice(0, FOCUS_CHARS);
    const all = [...(baseline ? locked : standardPoints(purpose, language)), ...own];
    if (!text || room <= 0 || all.some((p) => p.text.toLowerCase() === text.toLowerCase())) return;
    changeOwn([...own, { text, depth: "some", good: null, standard: false }]);
    setDraft("");
  }

  const standard = standardPoints(purpose, language).map((p, i) => ({ ...p, depth: standardDepths[i] ?? p.depth }));
  const allPoints = baseline ? [...locked, ...own] : [...standard, ...own];
  // A follow-up keeps its baseline's depths, so there is nothing to change: no warning there.
  const deepWarning = !baseline && tooDeep(allPoints, minutes);

  // Test employees: Claude plays three made-up people against the plan as it stands now.
  const [testing, setTesting] = useState(false);
  const [results, setResults] = useState<TestResult[] | null>(null);
  const [testFailed, setTestFailed] = useState(false);
  async function runTest() {
    setTesting(true);
    setTestFailed(false);
    setResults(null);
    const out = await testPlan({ purpose, question, teams: departments.map((d) => d.name), plan: { minutes, goal, context, points: baseline ? [...locked, ...own] : [...standard, ...own] } }).catch(() => null);
    setTesting(false);
    if (!out?.length) setTestFailed(true);
    else setResults(out);
  }

  async function start() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/mapping/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        purpose,
        question,
        deadline,
        departments,
        industry,
        // A follow-up sends only its new points; the server keeps the baseline's.
        plan: { minutes, goal, context, points: baseline ? own : [...standard, ...own].map((p) => ({ ...p, text: p.text.trim() })).filter((p) => p.text) },
        followUp: !!baseline,
      }),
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
      {hasRounds && (
        <>
          <SetCrumbs crumbs={[{ label: baseline ? t.followUpTitle : t.title, href: "/mapping" }]} />
          <BackToRounds />
        </>
      )}
      <PageHeader title={baseline ? t.followUpTitle : t.title} meta={baseline ? t.followUpIntro : t.intro} />

      {/* 1. The purpose decides the question, how Bacon follows up and what comes out. A follow-up keeps its baseline's. */}
      {!baseline && (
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
      )}

      {/* 2. What Bacon asks about and for how long. */}
      <section aria-labelledby="plan-title" className="flex flex-col gap-3">
        <h2 id="plan-title" className="flex items-center gap-2.5 text-card-title text-ink-strong">
          {!baseline && <StepNumber n={2} />}
          {t.planTitle}
        </h2>
        <div className="glass flex flex-col gap-5 rounded-2xl bg-surface-100 p-5 shadow-ring-1">
          {baseline ? (
            <AgentNote>
              <p className="text-ink-muted">{t.followUpLocked}</p>
            </AgentNote>
          ) : (
            <AgentNote>
              <p className="text-ink-muted">{sourceText && own.length ? t.planNote(sourceText) : t.planNoteNone}</p>
            </AgentNote>
          )}

          <label className="flex flex-col gap-1.5 text-small font-medium text-ink-strong">
            {t.goalTitle}
            <textarea
              value={goal}
              maxLength={GOAL_CHARS}
              rows={2}
              readOnly={!!baseline}
              onChange={(e) => {
                setGoalTouched(true);
                setGoal(e.target.value.replace(/\n/g, " "));
              }}
              className="w-full resize-none rounded-lg border border-line-control bg-surface-200 px-3 py-2.5 text-body font-normal leading-snug text-ink-strong outline-none [field-sizing:content] read-only:text-ink-muted focus:border-ink-strong"
            />
            <span className="text-meta font-normal text-ink-subtle">{t.goalHelp}</span>
          </label>

          <ol className="flex flex-col divide-y divide-line border-t border-line">
            {(baseline ? locked : standard).map((point, i) => (
              <li key={point.text} className="flex flex-col gap-2 py-3">
                <div className="flex items-start gap-3">
                  <LockIcon />
                  <span className="min-w-0 flex-1 text-body text-ink">{point.text}</span>
                  <Badge size="sm" className="flex-none">
                    {baseline ? t.fromBaseline : t.always}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pl-7">
                  {baseline ? (
                    <span className="text-meta text-ink-muted">{t.depths[point.depth]}</span>
                  ) : (
                    <DepthPicker value={point.depth} label={`${t.depthLabel}: ${point.text}`} names={t.depths} help={t.depthHelp} onChange={(d) => setStandardDepths((all) => all.map((x, j) => (j === i ? d : x)))} />
                  )}
                  {point.good && (
                    <span className="text-meta text-ink-subtle">
                      {t.goodLabel}: {point.good}
                    </span>
                  )}
                </div>
              </li>
            ))}
            {own.map((point, i) => (
              <li key={i} className="flex flex-col gap-2 py-3">
                <div className="flex items-start gap-2">
                  <span aria-hidden="true" className="mt-2.5 flex h-5 w-5 flex-none items-center justify-center rounded-pill" style={{ background: "var(--tint-cat)" }}>
                    <span className="h-1.5 w-1.5 rounded-pill" style={{ background: "var(--accent-cat)" }} />
                  </span>
                  {/* Grows with the text, so a long point wraps instead of hiding on a phone. */}
                  <textarea
                    aria-label={t.point(lockedOwn + i + 1)}
                    value={point.text}
                    maxLength={FOCUS_CHARS}
                    rows={1}
                    onChange={(e) => editOwn(i, { text: e.target.value.replace(/\n/g, " ") })}
                    className="min-h-10 min-w-0 flex-1 resize-none rounded-lg border border-line-control bg-surface-200 px-3 py-2 text-body leading-snug text-ink-strong outline-none [field-sizing:content] focus:border-ink-strong"
                  />
                  <button
                    type="button"
                    aria-label={t.removePoint(point.text)}
                    onClick={() => changeOwn(own.filter((_, j) => j !== i))}
                    className="flex h-10 w-10 flex-none cursor-pointer items-center justify-center rounded-pill text-ink-muted hover:bg-fill-hover hover:text-ink-strong"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pl-7">
                  <DepthPicker value={point.depth} label={`${t.depthLabel}: ${point.text}`} names={t.depths} help={t.depthHelp} onChange={(d) => editOwn(i, { depth: d })} />
                  {!goodOpen.includes(i) && !point.good && (
                    <button type="button" onClick={() => setGoodOpen((all) => [...all, i])} className="min-h-9 cursor-pointer text-meta font-medium text-ink underline underline-offset-4">
                      {t.goodAdd}
                    </button>
                  )}
                </div>
                {(goodOpen.includes(i) || point.good) && (
                  <label className="flex flex-col gap-1 pl-7 text-meta font-medium text-ink-muted">
                    {t.goodLabel}
                    <input
                      value={point.good ?? ""}
                      maxLength={GOOD_CHARS}
                      placeholder={t.goodPlaceholder}
                      onChange={(e) => editOwn(i, { good: e.target.value || null })}
                      className={`${FIELD} h-10 px-3 text-small`}
                    />
                  </label>
                )}
              </li>
            ))}
          </ol>

          {room > 0 ? (
            <div className="flex gap-2">
              <input
                aria-label={t.newPoint}
                placeholder={t.newPoint}
                value={draft}
                maxLength={FOCUS_CHARS}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addPoint();
                  }
                }}
                className={`${FIELD} min-w-0 flex-1 px-3`}
              />
              <Button variant="secondary" onClick={addPoint} disabled={!draft.trim()}>
                {t.addPoint}
              </Button>
            </div>
          ) : (
            <p className="text-meta text-ink-subtle">{t.maxPoints(MAX_FOCUS)}</p>
          )}
          <p className="text-meta text-ink-subtle">{t.depthNote}</p>

          <fieldset className="flex flex-col gap-2 border-t border-line pt-4">
            <legend className="float-left mb-2 w-full text-small font-medium text-ink-strong">{t.lengthTitle}</legend>
            <div className="flex flex-wrap gap-2">
              {LENGTHS.map((m) => (
                <Chip key={m} on={minutes === m} disabled={!!baseline && minutes !== m} onClick={() => setMinutes(m)} className="disabled:cursor-default disabled:opacity-40">
                  {t.lengths[m].label}
                  <span className={minutes === m ? "opacity-80" : "text-ink-muted"}>{t.lengths[m].note}</span>
                </Chip>
              ))}
            </div>
            <p className="text-meta text-ink-subtle">{t.lengthHelp}</p>
            {deepWarning && (
              <p role="status" className="flex items-start gap-2 text-small text-ink">
                <span aria-hidden="true" className="mt-1.5 h-2 w-2 flex-none rounded-pill bg-signal-warn" />
                {t.tooDeep(minutes)}
              </p>
            )}
          </fieldset>

          <div className="border-t border-line pt-4">
            {showContext ? (
              <label className="flex flex-col gap-1.5 text-small font-medium text-ink-strong">
                {t.contextLabel}
                <textarea
                  value={context}
                  maxLength={CONTEXT_CHARS}
                  rows={3}
                  onChange={(e) => setContext(e.target.value)}
                  className="w-full rounded-lg border border-line-control bg-surface-200 px-3 py-2.5 text-body font-normal leading-snug text-ink-strong outline-none focus:border-ink-strong"
                />
                <span className="text-meta font-normal text-ink-subtle">{t.contextHelp}</span>
              </label>
            ) : (
              <button type="button" onClick={() => setShowContext(true)} className="inline-flex min-h-control cursor-pointer items-center gap-2 text-small font-medium text-ink underline underline-offset-4">
                {t.contextAdd}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 3. The question, the deadline and the departments. */}
      <section aria-labelledby="setup-title" className="flex flex-col gap-3">
        <h2 id="setup-title" className="flex items-center gap-2.5 text-card-title text-ink-strong">
          {!baseline && <StepNumber n={3} />}
          {t.setupTitle}
        </h2>
        <div className="glass flex flex-col gap-4 rounded-2xl bg-surface-100 p-5 shadow-ring-1">
          <label className="flex flex-col gap-1.5 text-small font-medium text-ink-strong">
            {t.question}
            <span className="relative block">
              <input value={question} maxLength={200} readOnly={!!baseline} onChange={(e) => setQuestion(e.target.value)} className={`${FIELD} pl-3 pr-10 read-only:text-ink-muted`} />
              {baseline ? null : <EditIcon />}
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
              {busy ? t.starting : baseline ? t.startFollowUp : t.startMapping}
            </Button>
            <a href={`/i/preview?purpose=${purpose}&minutes=${minutes}`} target="_blank" rel="noopener" className="inline-flex min-h-control items-center text-small font-medium text-ink underline underline-offset-4">
              {t.preview}
            </a>
            {hasRounds && (
              <Link href="/mapping" className="inline-flex min-h-control items-center text-small font-medium text-ink-muted underline underline-offset-4 hover:text-ink">
                {all.index.cancel}
              </Link>
            )}
            {canTest && (
              <Button variant="secondary" onClick={runTest} disabled={testing}>
                {t.testRun}
              </Button>
            )}
          </div>
        </div>
      </section>

      {(testing || testFailed || results) && (
        <section aria-labelledby="test-title" aria-busy={testing} className="flex flex-col gap-3">
          <h2 id="test-title" className="text-card-title text-ink-strong">
            {t.testTitle}
          </h2>
          {testing && (
            <AgentNote>
              <p className="bacon-working text-ink-muted" role="status">
                {t.testRunning}
              </p>
            </AgentNote>
          )}
          {testFailed && (
            <p role="alert" className="text-small text-ink">
              {t.testFailed}
            </p>
          )}
          {results && (
            <>
              <p className="text-meta text-ink-subtle">{t.testHelp}</p>
              {results.map((r) => (
                <TestCard key={r.persona} r={r} t={t} />
              ))}
            </>
          )}
        </section>
      )}
      {footer}
    </main>
  );
}

type StartText = ReturnType<typeof useT>["mapping"]["start"];

/** One test interview: how it scored, the cards and insights it produced, and the conversation. */
function TestCard({ r, t }: { r: TestResult; t: StartText }) {
  const s = r.score;
  const checks: { ok: boolean; text: string }[] = [
    { ok: s.cards > 0 && s.concrete === s.cards, text: t.scoreConcrete(s.concrete, s.cards) },
    { ok: s.pointsComplete >= Math.ceil(s.points / 2), text: t.scorePoints(s.pointsComplete, s.points) },
    ...(s.followedPlant === null ? [] : [{ ok: s.followedPlant, text: s.followedPlant ? t.plantFollowed : t.plantMissed }]),
    { ok: !s.leakedNames.length, text: s.leakedNames.length ? t.leakedNames(s.leakedNames.join(", ")) : t.noNames },
    { ok: s.withinTime, text: s.withinTime ? t.withinTime : t.overTime },
  ];
  return (
    <div className="glass flex flex-col gap-3 rounded-2xl bg-surface-100 p-5 shadow-ring-1">
      <h3 className="text-body font-medium text-ink-strong">{r.persona}</h3>
      <ul className="flex flex-wrap gap-2">
        {checks.map((c) => (
          <li key={c.text}>
            <Badge size="sm" className="gap-1.5">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-pill" style={{ background: c.ok ? "var(--viz-value)" : "var(--viz-spend)" }} />
              {c.text}
            </Badge>
          </li>
        ))}
      </ul>
      {r.cards.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="text-meta font-medium text-ink-muted">{t.testCards}</span>
          <ul className="flex flex-col gap-0.5 text-small text-ink">
            {r.cards.map((c) => (
              <li key={c.title}>
                {c.title} <span className="text-ink-subtle">· {c.minutesPerWeek} min</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {r.insights.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="text-meta font-medium text-ink-muted">{t.testInsights}</span>
          <ul className="flex flex-col gap-0.5 text-small text-ink">
            {r.insights.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </div>
      )}
      <details className="text-small">
        <summary className="min-h-9 cursor-pointer font-medium text-ink underline underline-offset-4">{t.showConversation}</summary>
        <ol className="mt-2 flex flex-col gap-2">
          {r.transcript.map((l, i) => (
            <li key={i} className={`whitespace-pre-line rounded-lg px-3 py-2 ${l.from === "bacon" ? "bg-surface-200 text-ink" : "ml-8 bg-fill-active text-ink-strong"}`}>
              {l.text}
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}

/** Short, some or deep for one point, as a small segmented control. */
function DepthPicker({ value, label, names, help, onChange }: { value: Depth; label: string; names: Record<Depth, string>; help: Record<Depth, string>; onChange: (d: Depth) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-pill border border-line-control p-0.5">
      {DEPTHS.map((d) => (
        <button
          key={d}
          type="button"
          role="radio"
          aria-checked={value === d}
          title={help[d]}
          onClick={() => onChange(d)}
          className={`min-h-9 cursor-pointer rounded-pill px-3 text-meta font-medium transition-colors md:min-h-7 ${value === d ? "bg-primary text-primary-ink" : "text-ink-muted hover:text-ink-strong"}`}
        >
          {names[d]}
        </button>
      ))}
    </div>
  );
}

function LockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-1 flex-none text-ink-subtle">
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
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
  comparison,
  pointAnswers,
  footer,
}: {
  round: MappingRound;
  url: string;
  progress: MappingProgress;
  orgName: string;
  language: string;
  qrSvg: string;
  comparison?: Comparison | null;
  pointAnswers?: PointAnswers | null;
  // The round history, at the bottom.
  footer?: React.ReactNode;
}) {
  const all = useT().mapping;
  const t = all.running;
  const format = useFormat();
  const plan = useStartPlan();
  const initial = mappingEmail({ orgName: orgName || plan.company?.name || "", url, deadline: round.deadline, language, purpose: round.purpose, question: round.question, minutes: round.minutes });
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
      <BackToRounds />
      <div className="flex flex-col gap-2">
        <span className="flex items-center gap-2">
          <Badge size="sm" className="gap-1.5">
            <span className="h-1.5 w-1.5 rounded-pill" style={{ background: round.purpose === "challenges" ? "var(--viz-decide)" : "var(--viz-value)" }} aria-hidden="true" />
            {all.start.purposes[round.purpose].title}
          </Badge>
          {round.followUp && <Badge size="sm">{t.followUpBadge}</Badge>}
        </span>
        {/* Says whether people can still answer: a round past its deadline is closed, not running. */}
        <h1 className="text-page-title text-ink-strong">{round.open ? t.title : round.published ? t.sharedTitle_ : t.closedTitle}</h1>
        <p className="text-body text-ink-muted">
          {round.open
            ? t.progress(progress.responses, progress.people || null, format.longDate(round.deadline))
            : // Shared early: it closed when it was shared, not on its deadline.
              t.closedProgress(progress.responses, progress.people || null, format.longDate(round.deadline < new Date().toISOString().slice(0, 10) ? round.deadline : new Date().toISOString().slice(0, 10)))}
        </p>
      </div>

      {/* A challenges round has its own result: the baseline. */}
      {round.purpose === "challenges" && (
        <AgentNote actions={<ButtonLink href="/mapping/challenges">{t.seeBaseline}</ButtonLink>}>
          <p className="font-medium text-ink-strong">{t.baselineTitle}</p>
          <p className="text-ink-muted">{t.baselineBody}</p>
        </AgentNote>
      )}

      {/* A follow-up: the same tasks as in the baseline, before and now. */}
      {pointAnswers && <PointAnswersSection a={pointAnswers} t={t} format={format} />}
      {comparison && <ProgressSection p={comparison} t={t} format={format} />}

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
            <div className="flex flex-wrap items-center gap-3">
              <ButtonLink href="/mapping?follow">{t.followUp}</ButtonLink>
              <ButtonLink href="/mapping?new" variant="secondary">
                {t.startNew}
              </ButtonLink>
            </div>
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
                    <>
                      <ButtonLink href="/mapping?follow" variant="secondary">
                        {t.followUp}
                      </ButtonLink>
                      <ButtonLink href="/mapping?new" variant="secondary">
                        {t.startNew}
                      </ButtonLink>
                    </>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </section>
      {footer}
    </main>
  );
}

type RunningText = ReturnType<typeof useT>["mapping"]["running"];
const pct = (n: number) => `${Math.round(n * 100)} %`;

/**
 * Progress since the baseline: four key figures as before and now, the same tasks with time and
 * AI in use, the tools, and what holds people back. Green marks a change for the better, amber
 * for the worse; the words say the same, so colour is never the only signal.
 */
export function ProgressSection({ p, t, format }: { p: Comparison; t: RunningText; format: ReturnType<typeof useFormat> }) {
  const minutes = (n: number) => `${format.number(Math.round(n))} min`;
  const dot = (better: boolean | null) =>
    better === null ? null : <span aria-hidden="true" className="h-1.5 w-1.5 flex-none rounded-pill" style={{ background: better ? "var(--viz-value)" : "var(--viz-spend)" }} />;
  const delta = (before: string, now: string, better: boolean | null) => (
    <span className="inline-flex items-center gap-1.5 text-meta text-ink-muted">
      {dot(better)}
      {t.beforeNow(before, now)}
    </span>
  );
  const sign = (a: number, b: number) => (a === b ? null : b > a);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-card-title text-ink-strong">{t.progressTitle}</h2>
        <p className="text-meta text-ink-subtle">{p.enough ? t.progressHelp(p.minGroupSize) : t.progressEmpty(p.minGroupSize)}</p>
      </div>
      {p.enough && (
        <>
          <KpiRow
            label={t.progressTitle}
            items={[
              { label: t.kpiSaved, value: p.savedPerWeek === null ? "–" : minutes(p.savedPerWeek), note: t.kpiSavedNote },
              { label: t.kpiAi, value: p.aiShare ? pct(p.aiShare.after) : "–", delta: p.aiShare ? delta(pct(p.aiShare.before), pct(p.aiShare.after), sign(p.aiShare.before, p.aiShare.after)) : undefined },
              { label: t.kpiTools, value: String(p.toolCount.after), delta: delta(String(p.toolCount.before), String(p.toolCount.after), sign(p.toolCount.before, p.toolCount.after)) },
              { label: t.kpiPoints, value: p.points ? pct(p.points.after) : "–", delta: p.points ? delta(pct(p.points.before), pct(p.points.after), sign(p.points.before, p.points.after)) : undefined },
            ]}
          />

          {p.rows.length > 0 && (
            <div className="glass overflow-x-auto rounded-2xl bg-surface-100 p-5 shadow-ring-1">
              <table className="w-full min-w-[480px] text-left text-small">
                <thead className="text-meta text-ink-muted">
                  <tr className="border-b border-line">
                    <th scope="col" className="py-2 pr-3 font-medium">{t.task}</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">{t.before}</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">{t.after}</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">{t.change}</th>
                    <th scope="col" className="py-2 pl-3 text-right font-medium">{t.aiNow}</th>
                  </tr>
                </thead>
                <tbody>
                  {p.rows.map((r) => {
                    const change = r.after - r.before;
                    return (
                      <tr key={r.title} className="h-11 border-b border-line last:border-b-0 md:h-9">
                        <th scope="row" className="pr-3 font-normal text-ink">{r.title}</th>
                        <td className="px-3 text-right tabular-nums">{minutes(r.before)}</td>
                        <td className="px-3 text-right tabular-nums">{minutes(r.after)}</td>
                        <td className="px-3 text-right tabular-nums">
                          <span className="inline-flex items-center justify-end gap-1.5">
                            {dot(change === 0 ? null : change < 0)}
                            {change > 0 ? "+" : change < 0 ? "−" : ""}
                            {minutes(Math.abs(change))}
                          </span>
                        </td>
                        <td className="pl-3 text-right tabular-nums">{r.aiAfter === null ? "–" : pct(r.aiAfter)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {p.tools.length > 0 && (
            <div className="glass flex flex-col gap-2 rounded-2xl bg-surface-100 p-5 shadow-ring-1">
              <h3 className="text-small font-medium text-ink-strong">{t.toolsTitle}</h3>
              <ul className="flex flex-col divide-y divide-line">
                {p.tools.map((tool) => (
                  <li key={tool.name} className="flex items-center justify-between gap-3 py-2 text-small">
                    <span className="text-ink">{tool.name}</span>
                    <span className="flex items-center gap-2 text-ink-muted tabular-nums">
                      {tool.before === 0 && <Badge size="sm">{t.toolNew}</Badge>}
                      {tool.after === 0 && <Badge size="sm">{t.toolGone}</Badge>}
                      {delta(String(tool.before), String(tool.after), sign(tool.before, tool.after))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {p.blockers.length > 0 && (
            <div className="glass flex flex-col gap-2 rounded-2xl bg-surface-100 p-5 shadow-ring-1">
              <div className="flex flex-col gap-0.5">
                <h3 className="text-small font-medium text-ink-strong">{t.blockersTitle}</h3>
                <p className="text-meta text-ink-subtle">{t.blockersHelp}</p>
              </div>
              <ul className="flex flex-col gap-1.5">
                {p.blockers.map((b) => (
                  <li key={b} className="flex items-start gap-2 text-small text-ink">
                    <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 flex-none rounded-pill" style={{ background: "var(--viz-spend)" }} />
                    {b}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}

// Insight kinds keep the colour meanings: amber = what holds back, purple = an idea someone must
// decide on, blue = information (a pattern or a quote).
const INSIGHT_DOT: Record<string, string> = { blocker: "var(--viz-spend)", idea: "var(--viz-decide)", pattern: "var(--viz-info)", quote: "var(--viz-info)" };

/** "What they said": per point in the plan, how fully it was answered and what people said. */
export function PointAnswersSection({ a, t, format }: { a: PointAnswers; t: RunningText; format: ReturnType<typeof useFormat> }) {
  return (
    <section aria-labelledby="answers-title" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="answers-title" className="text-card-title text-ink-strong">
          {t.answersTitle}
        </h2>
        <p className="text-meta text-ink-subtle">{a.enough ? t.answersHelp(a.answers) : t.answersEmpty(a.minGroupSize)}</p>
      </div>
      {a.enough && (
        <ol className="glass flex flex-col divide-y divide-line rounded-2xl bg-surface-100 px-5 shadow-ring-1">
          {a.points.map((p) => {
            const share = a.answers ? p.complete / a.answers : 0;
            return (
              <li key={p.n} className="flex flex-col gap-2.5 py-4">
                <div className="flex items-start gap-3">
                  <span aria-hidden="true" className="flex h-6 w-6 flex-none items-center justify-center rounded-pill bg-fill-active text-caption font-semibold text-ink-strong">
                    {p.n}
                  </span>
                  <span className="min-w-0 flex-1 text-body text-ink-strong">{p.text}</span>
                </div>
                <div className="flex flex-col gap-1.5 pl-9">
                  {/* How fully it was answered: one bar, with the numbers in words beside it. */}
                  <div className="flex items-center gap-3">
                    <span aria-hidden="true" className="h-1.5 w-24 flex-none overflow-hidden rounded-pill bg-fill-active">
                      <span className="block h-full rounded-pill" style={{ width: `${Math.round(share * 100)}%`, background: "var(--viz-value)" }} />
                    </span>
                    <span className="text-meta text-ink-muted">
                      {p.complete || p.partial ? `${t.answeredFully(p.complete, a.answers)}${p.partial ? ` · ${t.answeredPartly(p.partial)}` : ""}` : t.notCovered}
                    </span>
                  </div>
                  {p.n === 1 && a.tasks.length > 0 && (
                    <div className="flex flex-col gap-1 pt-1">
                      <span className="text-meta font-medium text-ink-muted">{t.topTasks}</span>
                      <ul className="flex flex-col gap-0.5 text-small text-ink">
                        {a.tasks.map((task) => (
                          <li key={task.title}>
                            {task.title}{" "}
                            <span className="text-ink-subtle">
                              · {t.mentions(task.mentions)} · {format.number(task.minutes)} min
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {p.insights.length > 0 && (
                    <ul className="flex flex-col gap-1 pt-1">
                      {p.insights.map((i) => (
                        <li key={i.text} className="flex items-start gap-2 text-small text-ink">
                          <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 flex-none rounded-pill" style={{ background: INSIGHT_DOT[i.kind] ?? "var(--viz-context)" }} />
                          <span>
                            <span className="text-ink-muted">{t.insightKinds[i.kind] ?? i.kind}: </span>
                            {i.text}
                            {i.mentions > 1 && <span className="text-ink-subtle"> · {t.mentions(i.mentions)}</span>}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/**
 * An earlier round: what it was, what people said per point and, for a follow-up, the progress
 * since the round before. Read-only; the running round keeps its own page.
 */
export function RoundResult({
  round,
  label,
  responses,
  startedOn,
  pointAnswers,
  comparison,
  pager,
}: {
  pager?: React.ReactNode;
  round: MappingRound;
  label: string;
  responses: number;
  startedOn: string;
  pointAnswers: PointAnswers | null;
  comparison: Comparison | null;
}) {
  const all = useT().mapping;
  const t = all.running;
  const h = all.history;
  const format = useFormat();
  const state = round.open ? "open" : round.published ? "shared" : "closed";
  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-col gap-6">
      <BackToRounds />
      <div className="flex flex-col gap-2">
        <span className="flex flex-wrap items-center gap-2">
          <Badge size="sm" className="gap-1.5">
            <span className="h-1.5 w-1.5 rounded-pill" style={{ background: round.purpose === "challenges" ? "var(--viz-decide)" : "var(--viz-value)" }} aria-hidden="true" />
            {all.start.purposes[round.purpose].title}
          </Badge>
          <Badge size="sm">{h[state]}</Badge>
        </span>
        <h1 className="text-page-title text-ink-strong">{label}</h1>
        <p className="text-body text-ink-muted">
          {h.dates(format.longDate(startedOn), format.longDate(round.deadline))} · {h.answers(responses)}
        </p>
        <p className="text-small text-ink-muted">&ldquo;{round.question}&rdquo;</p>
      </div>
      {pointAnswers && <PointAnswersSection a={pointAnswers} t={t} format={format} />}
      {comparison && <ProgressSection p={comparison} t={t} format={format} />}
      <div className="flex flex-wrap items-center gap-3">
        <ButtonLink href="/ideas" variant="secondary">
          {h.seeUseCases}
        </ButtonLink>
      </div>
      {pager}
    </main>
  );
}
