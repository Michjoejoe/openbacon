"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { companyRange, markDone, nextStep, planSteps, updatePlan, useStartPlan, type Department, type PlanState, type StepId } from "@/lib/start-plan";
import { rangeFor, type SizeRangeId } from "@/lib/company-size";
import { useT } from "@/lib/i18n/client";
import type { Messages } from "@/lib/i18n/messages";
import type { Decision } from "@/lib/types";
import { ModuleTile } from "./module-tile";
import { DepartmentsEditor, departmentsValid } from "./departments-editor";
import { SizePicker } from "./size-picker";
import { AgentNote, Button, ButtonLink, ChoiceCard, Input } from "./ui";

type Source = { id: string; name: string; kind: "Accounting" | "Logins"; scopes: string };
type OwnerlessTool = { id: string; name: string; team: string; suggested: string };

export function Progress({ done, total, className = "", track = "bg-surface-100" }: { done: number; total: number; className?: string; track?: string }) {
  const t = useT().onboarding.plan;
  return (
    <div
      role="progressbar"
      aria-label={t.progressLabel}
      aria-valuenow={done}
      aria-valuemin={0}
      aria-valuemax={total}
      className={`h-2 overflow-hidden rounded-pill ${track} ${className}`}
    >
      <div className="h-full rounded-pill bg-[var(--viz-value)] transition-[width] duration-500" style={{ width: `${(done / total) * 100}%` }} />
    </div>
  );
}

function CheckIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

// What a finished step shows in its collapsed row.
function summary(id: StepId, plan: PlanState, sources: Source[], t: Messages["onboarding"]): string {
  const say = t.plan.summary;
  const sourceNames = (kind: Source["kind"]) =>
    sources.filter((s) => s.kind === kind && plan.sources?.includes(s.id)).map((s) => s.name).join(", ");
  switch (id) {
    case "company":
      if (!plan.company) return say.done;
      const range = companyRange(plan.company);
      return range ? say.company(plan.company.name, t.sizes[range]) : plan.company.name;
    case "departments": {
      const list = plan.departments ?? [];
      return list.length ? say.departments(list.length, list.reduce((n, d) => n + (d.people ?? 0), 0)) : say.done;
    }
    case "accounting":
      return sourceNames("Accounting") || say.done;
    case "logins":
      return sourceNames("Logins") || say.done;
    case "interviews":
      return say.mapping;
    case "register": {
      const n = Object.keys(plan.owners ?? {}).length;
      return n ? say.owners(n) : say.done;
    }
    case "decision":
      return say.decision;
    case "invite":
      return plan.invites?.length ? plan.invites.map((i) => i.email).join(", ") : say.done;
  }
}

export function StartPlanPage({
  org,
  ownerless,
  members,
  connections,
  decision,
}: {
  org: { name: string; size: number };
  ownerless: OwnerlessTool[];
  members: string[];
  connections: Source[];
  decision: Decision;
}) {
  const all = useT();
  const messages = all.onboarding;
  const t = messages.plan;
  const plan = useStartPlan();
  const next = nextStep(plan);
  const doneCount = planSteps.filter((s) => plan.done.includes(s.id)).length;
  const minutesLeft = planSteps.filter((s) => !plan.done.includes(s.id)).reduce((sum, s) => sum + s.minutes, 0);

  // One step open at a time. Follows the next step until the person opens another one.
  const [openId, setOpenId] = useState<StepId | null>(null);
  const open = openId ?? next?.id ?? null;
  const rowRefs = useRef<Partial<Record<StepId, HTMLLIElement | null>>>({});

  // A link like /start#interviews opens that step, and the address follows the open step,
  // so a reload or a shared link lands in the same place.
  useEffect(() => {
    const fromHash = window.location.hash.slice(1) as StepId;
    if (planSteps.some((s) => s.id === fromHash)) setOpenId(fromHash);
  }, []);
  useEffect(() => {
    if (open) window.history.replaceState(null, "", `#${open}`);
  }, [open]);

  function complete(id: StepId) {
    markDone(id);
    setOpenId(null); // fall back to the next open step
  }

  // Bring the newly opened step into view when the open step changes after a completion.
  const lastOpen = useRef(open);
  useEffect(() => {
    if (open && lastOpen.current && open !== lastOpen.current) {
      rowRefs.current[open]?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    lastOpen.current = open;
  }, [open]);

  const bodies: Record<StepId, ReactNode> = {
    company: (
      <CompanyStep
        org={
          plan.company
            ? { ...plan.company, sizeRange: companyRange(plan.company) }
            : { name: org.name, sizeRange: rangeFor(org.size).id, country: "Denmark", language: "Danish" }
        }
        onDone={() => complete("company")}
      />
    ),
    departments: (
      <DepartmentsStep
        initial={plan.departments ?? []}
        companySizeLabel={messages.sizes[companyRange(plan.company) ?? rangeFor(org.size).id]}
        onDone={() => complete("departments")}
      />
    ),
    accounting: <ConnectStep kind="Accounting" sources={connections} chosen={plan.sources ?? []} onDone={() => complete("accounting")} />,
    logins: <ConnectStep kind="Logins" sources={connections} chosen={plan.sources ?? []} onDone={() => complete("logins")} />,
    interviews: (
      <div className="flex flex-col items-start gap-3">
        <p className="text-body text-ink-muted">{t.interviewsBody}</p>
        <ButtonLink href="/mapping">{t.steps.interviews.action}</ButtonLink>
      </div>
    ),
    register: <OwnerStep tools={ownerless} members={members} approved={plan.owners ?? {}} onDone={() => complete("register")} />,
    decision: <DecisionStep decision={decision} onDone={() => complete("decision")} />,
    invite: <InviteStep onDone={() => complete("invite")} />,
  };

  return (
    <main className="mx-auto flex w-full max-w-[760px] flex-col gap-8">
      <div className="flex flex-col gap-4">
        {/* The page is called what the menu calls it; the line under it says what it is for. */}
        <div className="flex flex-col gap-1">
          <h1 className="text-page-title text-ink-strong">{all.nav.start}</h1>
          <p className="text-body text-ink-muted">{next ? t.title : t.allSet}</p>
        </div>
        <div className="flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between gap-4 text-small">
            <span className="text-ink-muted">
              {next ? t.progress(doneCount, planSteps.length, minutesLeft) : t.groundwork}
            </span>
            <span className="font-semibold">{Math.round((doneCount / planSteps.length) * 100)}%</span>
          </div>
          <Progress done={doneCount} total={planSteps.length} className="bg-fill-active" />
        </div>
      </div>

      {!next && (
        <AgentNote actions={<ButtonLink href="/">{t.goToOverview}</ButtonLink>}>
          <p className="font-medium text-ink-strong">{t.completeTitle}</p>
          <p className="text-ink-muted">{t.completeBody}</p>
        </AgentNote>
      )}

      <ol className="flex flex-col gap-2">
        {planSteps.map((step, i) => {
          const isDone = plan.done.includes(step.id);
          const isOpen = open === step.id;
          const bodyId = `step-${step.id}`;
          const text = t.steps[step.id];
          return (
            <li
              key={step.id}
              ref={(el) => {
                rowRefs.current[step.id] = el;
              }}
              className={`scroll-mt-6 overflow-hidden rounded-xl transition-colors border bg-surface-100 ${isOpen ? "border-ink" : "border-line"}`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={bodyId}
                onClick={() => setOpenId(isOpen ? (next?.id === step.id ? step.id : null) : step.id)}
                className="flex w-full cursor-pointer items-center gap-4 p-4 text-left md:px-5"
              >
                <span
                  className={`flex h-10 w-10 flex-none items-center justify-center rounded-pill text-small font-semibold ${
                    isDone ? "bg-tint-docs text-accent-docs" : isOpen ? "bg-primary text-primary-ink" : "bg-surface-100 text-ink-subtle shadow-ring-2"
                  }`}
                >
                  {isDone ? <CheckIcon /> : i + 1}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-card-title font-semibold">{text.title}</span>
                  {!isOpen && (
                    <span className="truncate text-small text-ink-muted">{isDone ? summary(step.id, plan, connections, messages) : text.why}</span>
                  )}
                </span>
                <span className="flex-none text-meta font-medium text-ink-muted">
                  {isDone ? (isOpen ? "" : t.edit) : isOpen ? "" : t.minutes(step.minutes)}
                </span>
              </button>
              {isOpen && (
                <div id={bodyId} className="px-4 pb-5 md:px-5 md:pl-[76px]">
                  <p className="mb-5 text-body leading-normal text-ink-muted">{text.why}</p>
                  {bodies[step.id]}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {doneCount > 0 && (
        <p className="text-meta text-ink-muted">
          {/* Only the ticks go: company, departments and interview setup stay. */}
          <button
            type="button"
            onClick={() => window.confirm(t.confirmReset) && updatePlan((s) => ({ ...s, done: [] }))}
            className="cursor-pointer font-medium text-ink underline underline-offset-2"
          >
            {t.startOver}
          </button>
        </p>
      )}
    </main>
  );
}

/* Steps --------------------------------------------------------------------- */


function StepActions({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
      <span className="text-meta text-ink-muted">{note}</span>
      {children}
    </div>
  );
}

type CompanyInput = { name: string; sizeRange: SizeRangeId | null; country: string; language: string };

function CompanyStep({ org, onDone }: { org: CompanyInput; onDone: () => void }) {
  const t = useT();
  const [name, setName] = useState(org.name);
  const [sizeRange, setSizeRange] = useState<SizeRangeId | null>(org.sizeRange);
  const valid = name.trim().length > 1 && sizeRange !== null;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid || !sizeRange) return;
    updatePlan((s) => ({
      ...s,
      company: { name: name.trim(), sizeRange, country: org.country, language: org.language },
    }));
    onDone();
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <label className="flex flex-col gap-2 text-small font-medium">
        {t.onboarding.plan.companyName}
        <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="organization" required />
      </label>
      <SizePicker id="start-size" value={sizeRange} onChange={setSizeRange} />
      <StepActions>
        <Button type="submit" disabled={!valid}>{t.common.save}</Button>
      </StepActions>
    </form>
  );
}

function DepartmentsStep({ initial, companySizeLabel, onDone }: { initial: Department[]; companySizeLabel: string; onDone: () => void }) {
  const t = useT().onboarding.plan;
  const [list, setList] = useState<Department[]>(initial);
  const valid = departmentsValid(list);

  return (
    <div>
      <DepartmentsEditor value={list} onChange={setList} companySizeLabel={companySizeLabel} />
      <StepActions note={!valid && list.length > 0 ? t.departmentsNote : undefined}>
        <Button
          disabled={!valid}
          onClick={() => {
            updatePlan((s) => ({ ...s, departments: list.map((d) => ({ ...d, name: d.name.trim() })) }));
            onDone();
          }}
        >
          {t.saveDepartments(list.length)}
        </Button>
      </StepActions>
    </div>
  );
}

const LIVE_CONNECTORS = new Set(["entra"]);

function ConnectStep({ kind, sources, chosen, onDone }: { kind: Source["kind"]; sources: Source[]; chosen: string[]; onDone: () => void }) {
  const t = useT().onboarding.plan;
  const options = sources.filter((s) => s.kind === kind);
  const [pick, setPick] = useState(options.find((o) => chosen.includes(o.id))?.id ?? options[0]?.id);
  const picked = options.find((o) => o.id === pick);

  return (
    <div>
      <div role="group" aria-label={kind === "Accounting" ? t.accountingGroup : t.loginGroup} className="grid gap-2 sm:grid-cols-3">
        {options.map((o) => {
          const on = o.id === pick;
          return (
            <ChoiceCard key={o.id} on={on} onClick={() => setPick(o.id)} className="text-body font-semibold">
              <span className={`flex h-5 w-5 flex-none items-center justify-center rounded-pill ${on ? "bg-primary text-primary-ink" : "border border-line-strong bg-surface-100"}`}>
                {on && <CheckIcon size={12} />}
              </span>
              {o.name}
            </ChoiceCard>
          );
        })}
      </div>
      <StepActions note={picked && t.readOnly(picked.scopes.toLowerCase())}>
        <Button
          disabled={!picked}
          onClick={() => {
            if (!picked) return;
            // Connectors that exist in code go through the real grant flow and come back
            // to a results page, which ticks off the step. The rest are still simulated.
            if (LIVE_CONNECTORS.has(picked.id)) {
              window.location.assign(`/api/connect/${picked.id}/start`);
              return;
            }
            updatePlan((s) => ({
              ...s,
              sources: [...(s.sources ?? []).filter((id) => !options.some((o) => o.id === id)), picked.id],
            }));
            onDone();
          }}
        >
          {t.connect(picked?.name ?? "")}
        </Button>
      </StepActions>
    </div>
  );
}

function OwnerStep({
  tools,
  members,
  approved,
  onDone,
}: {
  tools: OwnerlessTool[];
  members: string[];
  approved: Record<string, string>;
  onDone: () => void;
}) {
  const t = useT().onboarding.plan;
  const [owners, setOwners] = useState<Record<string, string>>(() =>
    Object.fromEntries(tools.map((t) => [t.id, approved[t.id] ?? t.suggested])),
  );

  return (
    <div>
      <p className="mb-3 text-small font-medium">{t.ownersIntro}</p>
      <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface-100 px-4">
        {tools.map((tool) => (
          <li key={tool.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="flex min-w-0 flex-col">
              <span className="text-body font-semibold">{tool.name}</span>
              <span className="text-meta text-ink-muted">{tool.team}</span>
            </span>
            <label className="sr-only" htmlFor={`owner-${tool.id}`}>
              {t.ownerOf(tool.name)}
            </label>
            <select
              id={`owner-${tool.id}`}
              value={owners[tool.id]}
              onChange={(e) => setOwners((o) => ({ ...o, [tool.id]: e.target.value }))}
              className="h-11 min-w-[150px] rounded-md border border-line-strong bg-surface-100 px-3 text-small outline-none focus:border-ink"
            >
              {members.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </li>
        ))}
      </ul>
      <StepActions note={t.ownersNote}>
        <Button
         
          onClick={() => {
            updatePlan((s) => ({ ...s, owners: { ...(s.owners ?? {}), ...owners } }));
            onDone();
          }}
        >
          {t.approveOwners(tools.length)}
        </Button>
      </StepActions>
    </div>
  );
}

function DecisionStep({ decision, onDone }: { decision: Decision; onDone: () => void }) {
  const t = useT().onboarding.plan;

  return (
    <div>
      <div className="flex gap-4 rounded-xl bg-surface-100 p-4 shadow-ring-1">
        <ModuleTile module={decision.module} />
        <div className="flex flex-col gap-1.5">
          <span className="text-caption font-medium text-ink-muted">{decision.tag}</span>
          <span className="text-card-title">{decision.title}</span>
          <span className="text-small leading-snug text-ink-muted">{decision.evidence}</span>
          <span className="mt-1 self-start rounded-pill bg-fill-active px-2.5 py-1 text-meta font-medium text-ink-strong">{decision.valueLabel}</span>
        </div>
      </div>
      <StepActions
        note={
          <Link href="/" className="font-medium text-ink underline underline-offset-2">
            {t.seeAllThree}
          </Link>
        }
      >
        <Button onClick={onDone}>{decision.action}</Button>
      </StepActions>
    </div>
  );
}

function InviteStep({ onDone }: { onDone: () => void }) {
  const t = useT().onboarding.plan;
  const [email, setEmail] = useState("");
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    updatePlan((s) => ({ ...s, invites: [...(s.invites ?? []), { email: email.trim(), role: "viewer" }] }));
    onDone();
  }

  return (
    <form onSubmit={submit}>
      <label className="flex flex-col gap-2 text-small font-medium">
        {t.workEmail}
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t.emailPlaceholder} autoComplete="off" />
      </label>
      <StepActions note={t.inviteNote}>
        <Button type="submit" disabled={!valid}>{t.sendInvite}</Button>
      </StepActions>
    </form>
  );
}
