"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { copyFor, languageName } from "@/lib/interview/copy";
import type { InterviewLanguage } from "@/lib/interview/types";
import { companyRange, markDone, updatePlan, useStartPlan, type Department, type Goal, type StepId } from "@/lib/start-plan";
import { Mascot, Wordmark } from "./brand";
import { GlyphTile, type Glyph } from "./module-tile";
import { WebsiteProfile, type ProfileValue } from "./company/website-profile";
import { DepartmentsEditor, departmentsValid } from "./departments-editor";
import { SizePicker } from "./size-picker";
import { rangeFor, type SizeRangeId } from "@/lib/company-size";
import { useT } from "@/lib/i18n/client";
import { MIN_GROUP_SIZE } from "@/lib/privacy";
import { Button, Chip, ChoiceCard, Input, Select, type Tint } from "./ui";

export type OnboardingStep = "welcome" | "company" | "about" | "departments" | "goals" | "sources" | "interviews" | "ready";

type Source = { id: string; name: string; kind: "Accounting" | "Logins"; scopes: string };

const order: OnboardingStep[] = ["welcome", "company", "about", "departments", "goals", "sources", "interviews", "ready"];

// The steps shown in the side list; their names and times are in the dictionary.
const listedSteps = order.filter((s): s is Exclude<OnboardingStep, "welcome"> => s !== "welcome");

// Line icons on v2 tints; the colour follows the same meanings as the modules.
const goalOptions: { id: Goal; icon: Glyph; tint: Tint }[] = [
  { id: "time", icon: "ideas", tint: "docs" },
  { id: "spend", icon: "spend", tint: "cat" },
  { id: "compliance", icon: "govern", tint: "chat" },
  { id: "adoption", icon: "adopt", tint: "mail" },
];

const welcomeCards: { icon: Glyph; tint: Tint }[] = [
  { icon: "discover", tint: "mail" },
  { icon: "listen", tint: "chat" },
  { icon: "report", tint: "docs" },
];

// Stored by English name in the browser (lib/start-plan.ts); only the label is translated.
const COUNTRIES = ["Denmark", "Sweden", "Norway", "Finland", "Germany"];
const LANGUAGES = ["Danish", "Swedish", "Norwegian", "Finnish", "English"];


export function Onboarding({
  initialStep,
  defaults,
  teams,
  sources,
}: {
  initialStep: OnboardingStep;
  defaults: { name: string; size: number };
  teams: string[];
  sources: Source[];
}) {
  const messages = useT().onboarding;
  const t = messages.flow;
  const router = useRouter();
  const saved = useStartPlan();
  const [step, setStep] = useState<OnboardingStep>(initialStep);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const [company, setCompany] = useState<{ name: string; sizeRange: SizeRangeId | null; country: string; language: string }>({
    name: defaults.name,
    sizeRange: rangeFor(defaults.size).id,
    country: "Denmark",
    language: "Danish",
  });
  const [goals, setGoals] = useState<Goal[]>(["time", "spend"]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [profile, setProfile] = useState<ProfileValue>({ website: "", industry: "", summary: "", customers: null, picks: [] });
  const [chosenSources, setChosenSources] = useState<string[]>([]);
  const [chosenTeams, setChosenTeams] = useState<string[]>(["Sales", "Customer service", "Finance"]);

  // Pick up earlier answers if the person comes back to finish. Browser state arrives
  // after the first render, so wait for it and apply it once.
  const loaded = useRef(false);
  useEffect(() => {
    if (loaded.current || saved.done.length + Object.keys(saved).length <= 1) return;
    loaded.current = true;
    if (saved.company) setCompany({ ...saved.company, sizeRange: companyRange(saved.company) });
    if (saved.goals) setGoals(saved.goals);
    if (saved.departments) setDepartments(saved.departments);
    if (saved.company?.website || saved.company?.industry)
      setProfile({
        website: saved.company.website ?? "",
        industry: saved.company.industry ?? "",
        summary: saved.profile?.summary ?? "",
        customers: saved.profile?.customers ?? null,
        picks: saved.profile?.picks ?? [],
      });
    if (saved.sources) setChosenSources(saved.sources);
    if (saved.teams?.length) setChosenTeams(saved.teams);
  }, [saved]);

  // Move focus to the new heading so screen readers and keyboards follow along.
  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  // Each step is its own history entry, so the browser's back and forward buttons move between steps.
  useEffect(() => {
    const onPop = () => {
      const fromUrl = new URLSearchParams(window.location.search).get("step") as OnboardingStep | null;
      setStep(fromUrl && order.includes(fromUrl) ? fromUrl : "welcome");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const index = order.indexOf(step);
  const go = (to: OnboardingStep) => {
    if (to === step) return;
    window.history.pushState(null, "", to === "welcome" ? "/onboarding" : `/onboarding?step=${to}`);
    setStep(to);
  };
  const next = () => go(order[Math.min(index + 1, order.length - 1)]);
  const back = () => go(order[Math.max(index - 1, 0)]);

  const interviewTeams = departmentsValid(departments) ? departments.map((d) => d.name.trim()) : teams;
  // Only teams that still exist, in case departments changed after picking.
  const pickedTeams = chosenTeams.filter((t) => interviewTeams.includes(t));
  const companyValid = company.name.trim().length > 1 && company.sizeRange !== null;

  function finish(sendInterviews: boolean) {
    const done: StepId[] = ["company"];
    if (departmentsValid(departments)) done.push("departments");
    const kinds = new Set(sources.filter((s) => chosenSources.includes(s.id)).map((s) => s.kind));
    if (kinds.has("Accounting")) done.push("accounting");
    if (kinds.has("Logins")) done.push("logins");
    updatePlan((s) => ({
      ...s,
      company: {
        name: company.name.trim(),
        sizeRange: company.sizeRange ?? undefined,
        country: company.country,
        language: company.language,
        website: profile.website || undefined,
        industry: profile.industry || undefined,
      },
      profile: profile.summary || profile.picks.length ? { summary: profile.summary, customers: profile.customers, picks: profile.picks } : s.profile,
      goals,
      departments: departmentsValid(departments) ? departments.map((d) => ({ ...d, name: d.name.trim() })) : s.departments,
      sources: chosenSources,
      teams: sendInterviews ? pickedTeams : [],
      onboarded: true,
    }));
    markDone(...done);
    go("ready");
  }

  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[340px_1fr]">
      {/* Left: where you are */}
      <aside className="auth-dots sticky top-0 hidden h-screen flex-col gap-10 border-r border-line bg-surface-100 px-8 py-8 lg:flex">
        <Link href="/" aria-label={t.homeLabel} className="no-underline">
          <Wordmark className="text-page-title" />
        </Link>
        <ol className="flex flex-col" aria-label={t.stepsLabel}>
          {listedSteps.map((id, i) => {
            const pos = order.indexOf(id);
            const state = pos < index ? "done" : pos === index ? "current" : "todo";
            const last = i === listedSteps.length - 1;
            return (
              <li key={id} aria-current={state === "current" ? "step" : undefined} className="relative">
                {/* The line that joins the steps into one path. */}
                {!last && <span aria-hidden="true" className={`absolute left-[23px] top-[42px] h-[calc(100%-28px)] w-px ${state === "done" ? "bg-accent-docs" : "bg-line-strong"}`} />}
                <div className={`relative flex items-center gap-3 rounded-xl py-2 pl-2 pr-4 ${state === "current" ? "bg-surface-000 shadow-ring-1" : ""}`}>
                  <span
                    className={`flex h-8 w-8 flex-none items-center justify-center rounded-pill text-meta font-semibold ${
                      state === "done" ? "bg-tint-docs text-accent-docs" : state === "current" ? "bg-primary text-primary-ink" : "bg-surface-000 text-ink-subtle shadow-ring-2"
                    }`}
                  >
                    {state === "done" ? <Check /> : i + 1}
                  </span>
                  <span className={`flex-1 text-body ${state === "todo" ? "text-ink-muted" : "font-medium text-ink-strong"}`}>{t.steps[id].label}</span>
                  {t.steps[id].hint && <span className="text-caption text-ink-subtle">{t.steps[id].hint}</span>}
                </div>
                {!last && <span aria-hidden="true" className="block h-3" />}
              </li>
            );
          })}
        </ol>
        <p className="mt-auto text-meta leading-snug text-ink-muted">
          {t.changeLater}
        </p>
      </aside>

      {/* Right: the step */}
      <div className="flex min-h-screen flex-col">
        <header className="flex items-center justify-between gap-4 px-4 pt-5 md:px-10 lg:justify-end">
          <Link href="/" aria-label={t.homeLabel} className="no-underline lg:hidden">
            <Wordmark />
          </Link>
          {step !== "ready" && (
            <Link href="/start" className="rounded-pill px-4 py-2.5 text-small font-medium text-ink-muted no-underline hover:bg-fill-hover hover:text-ink">
              {t.finishLater}
            </Link>
          )}
        </header>

        {step !== "welcome" && (
          <div className="mx-auto mt-4 w-full max-w-[720px] px-4 md:px-10">
            <div className="flex items-center justify-between text-meta text-ink-muted">
              <span>{t.stepOf(index, order.length - 1)}</span>
              <span>{t.steps[step as Exclude<OnboardingStep, "welcome">].label}</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-pill bg-fill-active" aria-hidden="true">
              <div className="h-full rounded-pill bg-primary transition-[width] duration-500" style={{ width: `${(index / (order.length - 1)) * 100}%` }} />
            </div>
          </div>
        )}

        <main className="mx-auto flex w-full max-w-[720px] flex-1 flex-col px-4 pt-8 md:px-10 md:pt-12">
          {step === "welcome" && (
            <StepShell
              headingRef={headingRef}
              title={t.welcome.title}
              lead={t.welcome.lead}
              large
              aside={<Mascot scene="mascot/hero-pig" width={130} className="bacon-roll hidden sm:block" />}
            >
              <ul className="grid gap-3 sm:grid-cols-3">
                {welcomeCards.map(({ icon, tint }, i) => ({ icon, tint, ...t.welcome.cards[i] })).map(({ icon, tint, title, text }) => (
                  <li key={icon} className="flex items-start gap-4 rounded-2xl bg-surface-000 p-4 shadow-ring-2 sm:flex-col sm:p-5">
                    <GlyphTile glyph={icon} tint={tint} size="lg" />
                    <span className="flex flex-col gap-1">
                      <b className="text-card-title font-medium text-ink-strong">{title}</b>
                      <span className="text-small leading-snug text-ink-muted">{text}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <Actions>
                <Button onClick={next} size="lg" className="px-7">{t.welcome.start}</Button>
              </Actions>
            </StepShell>
          )}

          {step === "company" && (
            <StepShell
              headingRef={headingRef}
              title={t.company.title}
              lead={t.company.lead}
              onSubmit={(e) => {
                e.preventDefault();
                if (companyValid) next();
              }}
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label={t.company.name} htmlFor="c-name" className="sm:col-span-2">
                  <Input id="c-name" required value={company.name} onChange={(e) => setCompany({ ...company, name: e.target.value })} autoComplete="organization" />
                </Field>
                <div className="sm:col-span-2">
                  <SizePicker id="c-size" value={company.sizeRange} onChange={(sizeRange) => setCompany({ ...company, sizeRange })} />
                </div>
                <Field label={t.company.country} htmlFor="c-country">
                  <Select id="c-country" value={company.country} onChange={(e) => setCompany({ ...company, country: e.target.value })}>
                    {COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {messages.countries[c] ?? c}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t.company.language} htmlFor="c-lang" hint={t.company.languageHint}>
                  <Select id="c-lang" value={company.language} onChange={(e) => setCompany({ ...company, language: e.target.value })}>
                    {LANGUAGES.map((l) => (
                      <option key={l} value={l}>
                        {messages.languages[l] ?? l}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Actions onBack={back}>
                <Button type="submit" disabled={!companyValid}>{t.continue}</Button>
              </Actions>
            </StepShell>
          )}

          {step === "about" && (
            <StepShell
              headingRef={headingRef}
              title={t.about.title}
              lead={t.about.lead}
            >
              <WebsiteProfile value={profile} onChange={setProfile} />
              <Actions onBack={back} onSkip={!profile.industry ? next : undefined}>
                <Button onClick={next} disabled={!profile.industry}>
                  {t.continue}
                </Button>
              </Actions>
            </StepShell>
          )}

          {step === "departments" && (
            <StepShell
              headingRef={headingRef}
              title={t.departments.title}
              lead={t.departments.lead}
            >
              <DepartmentsEditor value={departments} onChange={setDepartments} companySizeLabel={company.sizeRange ? messages.sizes[company.sizeRange] : undefined} />
              <Actions onBack={back} onSkip={departments.length === 0 ? next : undefined}>
                <Button onClick={next} disabled={!departmentsValid(departments)}>
                  {departments.length ? t.departments.save(departments.length) : t.continue}
                </Button>
              </Actions>
            </StepShell>
          )}

          {step === "goals" && (
            <StepShell headingRef={headingRef} title={t.goals.title} lead={t.goals.lead}>
              <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label={t.goals.label}>
                {goalOptions.map((g) => {
                  const on = goals.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setGoals((list) => toggle(list, g.id))}
                      className={`relative flex cursor-pointer items-start gap-4 rounded-xl p-4 text-left transition-colors ${on ? "border border-ink-strong bg-surface-000 shadow-[inset_0_0_0_1px_var(--ink-strong)]" : "border border-line-strong bg-surface-000 hover:border-line-control"}`}
                    >
                      <GlyphTile glyph={g.icon} tint={g.tint} size="lg" />
                      <span className="flex flex-col gap-1 pr-6">
                        <b className="text-card-title">{t.goals.options[g.id].title}</b>
                        <span className="text-small leading-snug text-ink-muted">{t.goals.options[g.id].text}</span>
                      </span>
                      <Tick on={on} />
                    </button>
                  );
                })}
              </div>
              <Actions onBack={back}>
                <Button onClick={next} disabled={goals.length === 0}>{t.continue}</Button>
              </Actions>
            </StepShell>
          )}

          {step === "sources" && (
            <StepShell headingRef={headingRef} title={t.sources.title} lead={t.sources.lead}>
              {(["Accounting", "Logins"] as const).map((kind) => (
                <fieldset key={kind} className="flex flex-col gap-2">
                  <legend className="mb-2 text-meta font-medium text-ink-muted">
                    {kind === "Accounting" ? t.sources.accounting : t.sources.logins}
                  </legend>
                  {sources
                    .filter((s) => s.kind === kind)
                    .map((s) => {
                      const on = chosenSources.includes(s.id);
                      return (
                        <ChoiceCard key={s.id} on={on} onClick={() => setChosenSources((list) => toggle(list, s.id))} className="justify-between gap-4">
                          <span className="flex flex-col">
                            <b className="text-body">{s.name}</b>
                            <span className="text-meta text-ink-muted">{s.scopes}</span>
                          </span>
                          <span className={`flex-none rounded-pill px-3 py-1.5 text-meta font-semibold ${on ? "bg-primary text-primary-ink" : "bg-surface-200"}`}>
                            {on ? t.sources.selected : t.sources.connect}
                          </span>
                        </ChoiceCard>
                      );
                    })}
                </fieldset>
              ))}
              <p className="text-meta text-ink-muted">{t.sources.note}</p>
              <Actions onBack={back} onSkip={chosenSources.length === 0 ? next : undefined}>
                <Button onClick={next} disabled={chosenSources.length === 0}>
                  {chosenSources.length ? t.sources.connectN(chosenSources.length) : t.continue}
                </Button>
              </Actions>
            </StepShell>
          )}

          {step === "interviews" && (
            <StepShell headingRef={headingRef} title={t.interviews.title} lead={t.interviews.lead}>
              <div className="grid gap-6 md:grid-cols-[1fr_220px]">
                <div className="flex flex-col gap-4">
                  <div className="flex flex-wrap gap-2" role="group" aria-label={t.interviews.teamsLabel}>
                    {interviewTeams.map((team) => {
                      const on = chosenTeams.includes(team);
                      return (
                        <Chip key={team} on={on} onClick={() => setChosenTeams((list) => toggle(list, team))} className="text-small">
                          {on && <Check />}
                          {team}
                        </Chip>
                      );
                    })}
                  </div>
                  <p className="text-small text-ink-muted">
                    {pickedTeams.length ? t.interviews.picked(pickedTeams.length, MIN_GROUP_SIZE) : t.interviews.pickOne}
                  </p>
                </div>
                <PhonePreview language={company.language} />
              </div>
              <Actions onBack={back} onSkip={() => finish(false)} skipLabel={t.interviews.decideLater}>
                <Button onClick={() => finish(true)} disabled={pickedTeams.length === 0}>
                  {pickedTeams.length ? t.interviews.continueWith(pickedTeams.length) : t.continue}
                </Button>
              </Actions>
            </StepShell>
          )}

          {step === "ready" && <Ready headingRef={headingRef} onDone={() => router.push("/")} />}
        </main>
      </div>
    </div>
  );
}


function StepShell({
  headingRef,
  title,
  lead,
  children,
  onSubmit,
  large = false,
  aside,
}: {
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  title: string;
  lead: string;
  children: ReactNode;
  onSubmit?: (e: FormEvent) => void;
  large?: boolean;
  aside?: ReactNode;
}) {
  const body = (
    <div className="flex flex-1 flex-col gap-8">
      <div className="flex items-end justify-between gap-6">
        <div className="flex flex-col gap-3">
          <h1
            ref={headingRef}
            tabIndex={-1}
            className={`${large ? "text-[40px] leading-[1.1] md:text-[48px]" : "text-[32px] leading-tight"} font-light tracking-[-0.02em] text-ink-strong outline-none`}
          >
            {title}
          </h1>
          <p className="max-w-[540px] text-card-title font-normal leading-normal text-ink-muted">{lead}</p>
        </div>
        {aside}
      </div>
      {children}
    </div>
  );
  return onSubmit ? (
    <form onSubmit={onSubmit} className="flex flex-1 flex-col">
      {body}
    </form>
  ) : (
    body
  );
}

function Actions({ children, onBack, onSkip, skipLabel }: { children: ReactNode; onBack?: () => void; onSkip?: () => void; skipLabel?: string }) {
  const t = useT();
  return (
    // Sticks to the bottom, so the next button is in reach on long steps.
    <div className="sticky bottom-0 z-10 -mx-4 mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-000/85 px-4 py-4 backdrop-blur md:-mx-10 md:px-10">
      <div>
        {onBack && (
          <Button variant="secondary" onClick={onBack}>
            {t.common.back}
          </Button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {onSkip && (
          <button type="button" onClick={onSkip} className="min-h-control cursor-pointer rounded-pill px-4 text-small font-medium text-ink-muted hover:bg-fill-hover hover:text-ink">
            {skipLabel ?? t.onboarding.flow.skip}
          </button>
        )}
        {children}
      </div>
    </div>
  );
}

function Field({ label, htmlFor, hint, className = "", children }: { label: string; htmlFor: string; hint?: string; className?: string; children: ReactNode }) {
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <label htmlFor={htmlFor} className="text-small font-medium text-ink-strong">
        {label}
      </label>
      {children}
      {hint && <span className="text-meta text-ink-muted">{hint}</span>}
    </div>
  );
}

function Check() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

function Tick({ on }: { on: boolean }) {
  return (
    <span className={`absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-pill ${on ? "bg-primary text-primary-ink" : "border border-line-strong bg-surface-100"}`} aria-hidden="true">
      {on && <Check />}
    </span>
  );
}

// What employees see first. The agent always says it is an AI before anything else.
function PhonePreview({ language }: { language: string }) {
  // The same words employees get, in the language chosen above (it is stored by name).
  const code = (Object.entries(languageName).find(([, name]) => name === language)?.[0] ?? "en") as InterviewLanguage;
  const c = copyFor(code);
  const messages = useT().onboarding;
  const shown = messages.languages[language] ?? language;
  return (
    <figure className="m-0 flex flex-col items-center gap-2">
      <div role="img" aria-label={messages.flow.interviews.preview(shown)} className="w-[200px] rounded-3xl border-[6px] border-ink bg-surface-100 p-3">
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-pill bg-line" />
        <div className="rounded-lg border border-line bg-surface-050 p-3">
          <GlyphTile glyph="listen" tint="chat" />
          <p className="mt-2 text-caption leading-snug">{c.disclosure}</p>
          <p className="mt-1 text-caption leading-snug text-ink-muted">{c.consentLead(5)}</p>
        </div>
        <div className="mt-3 flex h-9 items-center justify-center rounded-pill bg-primary text-caption font-semibold text-primary-ink">{c.start}</div>
      </div>
      <figcaption className="text-caption text-ink-muted">{messages.flow.interviews.whatTheySee(shown)}</figcaption>
    </figure>
  );
}

function Ready({ headingRef, onDone }: { headingRef: React.RefObject<HTMLHeadingElement | null>; onDone: () => void }) {
  const t = useT().onboarding.flow.ready;
  const lines = t.lines;
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (shown >= lines.length) return;
    const timer = setTimeout(() => setShown((n) => n + 1), 550);
    return () => clearTimeout(timer);
  }, [shown, lines.length]);

  return (
    <StepShell headingRef={headingRef} title={t.title} lead={t.lead}>
      <div className="-mt-2">
        <Mascot scene="scenes/scene-6-hammock" width={150} />
      </div>
      <ul className="flex flex-col gap-2" aria-live="polite">
        {lines.map((line, i) => (
          <li
            key={line}
            className={`flex items-center gap-3 rounded-lg border border-line bg-surface-100 px-4 py-3 text-body transition-all duration-300 ${i < shown ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"}`}
          >
            <span className="flex h-7 w-7 flex-none items-center justify-center rounded-pill bg-fill-active">
              <Check />
            </span>
            {line}
          </li>
        ))}
      </ul>
      <Actions>
        <Link href="/start" className="min-h-control rounded-pill px-4 py-3 text-small font-medium text-ink-muted no-underline hover:bg-surface-200 hover:text-ink">
          {t.seePlan}
        </Link>
        <Button onClick={onDone} size="lg" className="px-7">
          {t.overview}
        </Button>
      </Actions>
    </StepShell>
  );
}
