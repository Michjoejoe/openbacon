"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { confirmBriefSections, generateBrief, saveBriefSection, startPilotPlan } from "@/app/(app)/ideas/actions";
import { confirmSections, mergeBrief, saveSection, useBriefEdits } from "@/lib/brief-store";
import { useFormat, useLocale, useT } from "@/lib/i18n/client";
import { useIsAdmin } from "@/lib/role-context";
import { MODELS } from "@/lib/models";
import type { UseCase } from "@/lib/types";
import { briefEmail, sectionFields, SECTION_IDS, sectionTitle, type Brief, type FieldDef, type SectionId } from "@/lib/use-case-brief";
import { StatusPill } from "../table/ideas-table";
import { ShareMenu } from "../table/share-menu";
import { Badge, Button, Input, Select, Textarea } from "../ui";
import { EconomicsStrip, SectionBody, useDateOrNotSet } from "./brief-view";

export type LiveUseCase = {
  owners: { id: string; name: string }[];
  pilot: { start: string | null; evaluate: string | null; successMetric: string | null; testers: string | null; ownerId: string } | null;
  evidence: number;
};

/**
 * A use case with its brief. With `live`, it is a real organisation's: edits are saved on the server
 * and Bacon can write the brief. Without it, the demo keeps edits in the browser.
 */
export function UseCasePage({ useCase, draft, live }: { useCase: UseCase; draft: { brief: Brief; confirmed: SectionId[] } | null; live?: LiveUseCase }) {
  const t = useT();
  const fmt = useFormat();
  const locale = useLocale();
  const isAdmin = useIsAdmin();
  const edits = useBriefEdits();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<SectionId | null>(null);

  if (!draft) return <NoBrief useCase={useCase} live={live} />;

  const { brief, confirmed } = live ? draft : mergeBrief(draft, edits[useCase.id]);
  const open = SECTION_IDS.filter((s) => !confirmed.includes(s));

  // Real data goes to the server; the demo stays in this browser.
  const run = (action: () => Promise<{ ok: boolean; message?: string }>, after?: () => void) =>
    startTransition(async () => {
      setError(null);
      const result = await action();
      if (!result.ok) return setError(result.message ?? t.common.couldNotSave);
      after?.();
      router.refresh();
    });
  const confirmAll = () => (live ? run(() => confirmBriefSections(useCase.id, open)) : confirmSections(useCase.id, open));
  const confirmOne = (id: SectionId) => (live ? run(() => confirmBriefSections(useCase.id, [id])) : confirmSections(useCase.id, [id]));
  const save = (id: SectionId, values: Record<string, string | number>) => {
    if (live) return run(() => saveBriefSection(useCase.id, id, values, true), () => setEditing(null));
    saveSection(useCase.id, id, values as Partial<Brief[typeof id]>, true);
    setEditing(null);
  };

  return (
    <main className="mx-auto flex w-full max-w-[900px] flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex max-w-[640px] flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <StatusPill status={useCase.status} />
            <Badge>{useCase.team}</Badge>
            {useCase.ownerName && <Badge>{t.ideas.useCase.owner(useCase.ownerName)}</Badge>}
          </div>
          <h1 className="text-page-title text-ink-strong">{useCase.title}</h1>
          <p className="text-body text-ink-muted">{brief.fix.summary}</p>
        </div>
        {!live && <ShareMenu
          content={{
            livePath: `/share/use-case/${useCase.id}`,
            title: useCase.title,
            subtitle: `${t.status[useCase.status]} · ${useCase.team}`,
            summary: "",
            email: (link) => briefEmail(useCase.title, `${t.status[useCase.status]} · ${useCase.team}`, brief, link, fmt.dkk, locale),
          }}
        />}
      </div>

      <EconomicsStrip brief={brief} />

      {error && (
        <p role="alert" className="rounded-lg bg-signal-danger-bg px-4 py-3 text-body text-signal-danger">
          {error}
        </p>
      )}

      {live && <PilotPanel useCase={useCase} brief={brief} live={live} isAdmin={isAdmin} pending={pending} run={run} />}

      {/* How far the AI lead is with reviewing Bacon's draft. */}
      <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-100 px-4 py-3 shadow-ring-1">
        {/* Dashes and text side by side on a computer; text under the dashes on a phone. */}
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <span className="flex flex-none gap-1" aria-hidden="true">
            {SECTION_IDS.map((s) => (
              <span key={s} className={`h-2 w-6 rounded-pill ${confirmed.includes(s) ? "bg-[var(--viz-value)]" : "bg-fill-active"}`} />
            ))}
          </span>
          <span className="text-small">
            <b>{t.ideas.useCase.sectionsOf(confirmed.length, SECTION_IDS.length)}</b> {t.ideas.useCase.sectionsConfirmed}
            {open.length > 0 && <span className="text-ink-muted"> · {t.ideas.useCase.draftedRest}</span>}
          </span>
        </div>
        {isAdmin && open.length > 0 && (
          <Button disabled={pending} onClick={confirmAll}>
            {t.ideas.useCase.confirmAll}
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-4">
        {SECTION_IDS.map((id) => (
          <section key={id} aria-labelledby={`sec-${id}`} className="rounded-xl border border-line bg-surface-100 p-5 md:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 id={`sec-${id}`} className="text-card-title">
                  {sectionTitle(id, locale)}
                </h2>
                {confirmed.includes(id) && (
                  <Badge size="sm" className="gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-pill bg-[var(--viz-value)]" aria-hidden="true" />
                    {t.ideas.useCase.confirmed}
                  </Badge>
                )}
              </div>
              {isAdmin && editing !== id && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setEditing(id)}
                    className="min-h-control cursor-pointer rounded-pill px-4 text-small font-semibold hover:bg-surface-200"
                  >
                    {t.common.edit}
                  </button>
                  {!confirmed.includes(id) && (
                    <Button disabled={pending} onClick={() => confirmOne(id)}>
                      {t.ideas.useCase.confirm}
                    </Button>
                  )}
                </div>
              )}
            </div>
            {editing === id ? (
              <SectionForm
                id={id}
                brief={brief}
                onCancel={() => setEditing(null)}
                onSave={(values) => save(id, values)}
              />
            ) : (
              <SectionBody id={id} brief={brief} useCase={useCase} />
            )}
          </section>
        ))}
      </div>
    </main>
  );
}

/* No brief yet ------------------------------------------------------------------- */

function NoBrief({ useCase, live }: { useCase: UseCase; live?: LiveUseCase }) {
  const t = useT();
  const isAdmin = useIsAdmin();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const write = () =>
    startTransition(async () => {
      setError(null);
      const result = await generateBrief(useCase.id);
      if (!result.ok) return setError(result.message ?? t.ideas.useCase.tryAgain);
      router.refresh();
    });
  return (
    <main className="mx-auto flex w-full max-w-[900px] flex-col gap-6">
      <div className="flex max-w-[640px] flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <StatusPill status={useCase.status} />
          <Badge>{useCase.team}</Badge>
        </div>
        <h1 className="text-page-title text-ink-strong">{useCase.title}</h1>
        {useCase.description && <p className="text-body text-ink-muted">{useCase.description}</p>}
      </div>
      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface-100 p-5 md:p-6">
        <h2 className="text-card-title">{t.ideas.useCase.noBriefTitle}</h2>
        <p className="max-w-[560px] text-body leading-snug">{t.ideas.useCase.noBriefBody(live?.evidence ?? 0, useCase.team)}</p>
        {error && (
          <p role="alert" className="rounded-lg bg-signal-danger-bg px-4 py-3 text-body text-signal-danger">
            {error}
          </p>
        )}
        {isAdmin && live ? (
          <Button onClick={write} disabled={pending} className="self-start">
            {pending ? t.ideas.useCase.writing : t.ideas.useCase.write}
          </Button>
        ) : (
          <p className="text-meta">{t.ideas.useCase.askLead}</p>
        )}
      </section>
    </main>
  );
}

/* Pilot ---------------------------------------------------------------------------- */

const today = () => new Date().toISOString().slice(0, 10);
const inDays = (from: string, days: number) => new Date(new Date(`${from}T12:00:00Z`).getTime() + days * 86_400_000).toISOString().slice(0, 10);

function PilotPanel({
  useCase,
  brief,
  live,
  isAdmin,
  pending,
  run,
}: {
  useCase: UseCase;
  brief: Brief;
  live: LiveUseCase;
  isAdmin: boolean;
  pending: boolean;
  run: (action: () => Promise<{ ok: boolean; message?: string }>, after?: () => void) => void;
}) {
  const t = useT();
  const u = t.ideas.useCase;
  const f = t.ideas.brief.fields;
  const formatDate = useDateOrNotSet();
  const [open, setOpen] = useState(false);
  const [ownerId, setOwnerId] = useState(live.owners[0]?.id ?? "");
  const [start, setStart] = useState(today());
  const [evaluate, setEvaluate] = useState(inDays(today(), 28));
  const [metric, setMetric] = useState(brief.pilot.successMetric);
  const volunteers = useCase.volunteers ?? [];
  const [testers, setTesters] = useState<string[]>(volunteers.map((v) => v.name));

  if (live.pilot) {
    const p = live.pilot;
    const owner = live.owners.find((o) => o.id === p.ownerId)?.name ?? useCase.ownerName;
    return (
      <section aria-labelledby="pilot-plan" className="flex flex-col gap-3 rounded-xl border border-line bg-surface-100 p-5 md:p-6">
        <h2 id="pilot-plan" className="text-card-title">
          {u.pilotRunning}
        </h2>
        <dl className="grid gap-3 text-body sm:grid-cols-2">
          <div><dt className="text-meta">{t.ideas.table.owner}</dt><dd className="m-0 font-semibold">{owner ?? t.common.notSet}</dd></div>
          <div><dt className="text-meta">{f.evaluate.label}</dt><dd className="m-0 font-semibold">{formatDate(p.evaluate)}</dd></div>
          <div className="sm:col-span-2"><dt className="text-meta">{f.successMetric.label}</dt><dd className="m-0 font-semibold">{p.successMetric ?? brief.pilot.successMetric}</dd></div>
          {p.testers && <div className="sm:col-span-2"><dt className="text-meta">{u.testers}</dt><dd className="m-0 font-semibold">{p.testers}</dd></div>}
        </dl>
      </section>
    );
  }
  if (!isAdmin || useCase.status !== "new") return null;

  if (!open) {
    return (
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-100 p-5">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-card-title font-semibold">{u.readyTitle}</h2>
          <p className="text-small">{u.readyBody}</p>
        </div>
        <Button onClick={() => setOpen(true)}>{u.startPilot}</Button>
      </section>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(() => startPilotPlan(useCase.id, { ownerId, start, evaluate, successMetric: metric, testers }), () => setOpen(false));
      }}
      className="flex flex-col gap-4 rounded-xl border border-line bg-surface-100 p-5 md:p-6"
    >
      <h2 className="text-card-title">{u.startPilot}</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1.5 text-small font-medium">
          {t.ideas.table.owner}
          <Select required value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
            {live.owners.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1.5 text-small font-medium">
          {f.start.label}
          <Input type="date" required value={start} onChange={(e) => { setStart(e.target.value); setEvaluate(inDays(e.target.value, 28)); }} />
        </label>
        <label className="flex flex-col gap-1.5 text-small font-medium">
          {f.evaluate.label}
          <Input type="date" required min={start} value={evaluate} onChange={(e) => setEvaluate(e.target.value)} />
        </label>
      </div>
      <label className="flex flex-col gap-1.5 text-small font-medium">
        {f.successMetric.label}
        <Input required value={metric} maxLength={200} onChange={(e) => setMetric(e.target.value)} />
      </label>
      {volunteers.length > 0 && (
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-small font-medium">{u.testersOffered}</legend>
          {volunteers.map((v) => (
            <label key={v.name} className="flex min-h-control cursor-pointer items-center gap-3 text-body">
              <input
                type="checkbox"
                checked={testers.includes(v.name)}
                onChange={() => setTesters((t) => (t.includes(v.name) ? t.filter((x) => x !== v.name) : [...t, v.name]))}
                className="h-5 w-5 accent-ink"
              />
              {v.name}
              {v.team && <span className="text-ink-muted">· {v.team}</span>}
            </label>
          ))}
        </fieldset>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => setOpen(false)} className="min-h-control cursor-pointer rounded-pill px-4 text-small font-semibold hover:bg-surface-000/60">
          {t.common.cancel}
        </button>
        <Button type="submit" disabled={pending || !ownerId}>
          {pending ? u.starting : u.startPilot}
        </Button>
      </div>
    </form>
  );
}


function SectionForm({
  id,
  brief,
  onSave,
  onCancel,
}: {
  id: SectionId;
  brief: Brief;
  onSave: (values: Record<string, string | number>) => void;
  onCancel: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const defs = sectionFields(id, locale);
  const current = brief[id] as Record<string, string | number>;
  const [values, setValues] = useState<Record<string, string | number>>({ ...current });
  // The cost section shows custom prices only when the build uses "Other model".
  const context: Record<string, string | number> = { ...values, model: brief.build.model, ...(id === "build" ? values : {}) };
  const fields = defs.filter((f) => !f.showIf || String(context[f.showIf.key]) === f.showIf.value);

  function submit(e: FormEvent) {
    e.preventDefault();
    const clean: Record<string, string | number> = {};
    for (const f of defs) {
      const v = values[f.key];
      clean[f.key] = f.type === "number" ? Math.max(0, Number(v) || 0) : String(v ?? "").trim();
    }
    onSave(clean);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => (
          <Field key={f.key} def={f} value={values[f.key] ?? ""} onChange={(v) => setValues((s) => ({ ...s, [f.key]: v }))} />
        ))}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onCancel} className="min-h-control cursor-pointer rounded-pill px-4 text-small font-semibold hover:bg-surface-200">
          {t.common.cancel}
        </button>
        <Button type="submit">{t.ideas.useCase.saveAndConfirm}</Button>
      </div>
    </form>
  );
}

function Field({ def, value, onChange }: { def: FieldDef; value: string | number; onChange: (v: string | number) => void }) {
  const id = `f-${def.key}`;
  const wide = def.type === "textarea";
  const options = def.key === "model" ? MODELS.map((m) => ({ value: m.id, label: m.name })) : (def.options ?? []);
  return (
    <div className={`flex flex-col gap-1.5 ${wide ? "sm:col-span-2" : ""}`}>
      <label htmlFor={id} className="text-small font-medium">
        {def.label}
      </label>
      {def.type === "textarea" ? (
        <Textarea id={id} rows={3} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : def.type === "select" ? (
        <Select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      ) : (
        <div className="flex items-center gap-2">
          <Input
            id={id}
            type={def.type === "date" ? "date" : def.type === "number" ? "number" : "text"}
            inputMode={def.type === "number" ? "decimal" : undefined}
            min={def.type === "number" ? 0 : undefined}
            step={def.type === "number" ? "any" : undefined}
            value={value}
            onChange={(e) => onChange(def.type === "number" ? e.target.value : e.target.value)} />
          {def.suffix && <span className="flex-none text-meta text-ink-muted">{def.suffix}</span>}
        </div>
      )}
      {def.hint && <span className="text-caption text-ink-muted">{def.hint}</span>}
    </div>
  );
}
