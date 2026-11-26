"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { createProgrammeAction } from "@/app/(app)/programmes/actions";
import { OFFERED_PROFILES } from "@/lib/interview/profiles";
import { useLocale, useT } from "@/lib/i18n/client";
import { defaultConfig, type RespondentMode, type Scope } from "@/lib/programmes/config";
import { Button, Card, Chip, ChoiceCard, Input, PageHeader, Textarea } from "../ui";

const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

function Field({ label, help, htmlFor, children }: { label: string; help?: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-small font-medium text-ink-strong">
        {label}
      </label>
      {children}
      {help && <p className="text-meta text-ink-subtle">{help}</p>}
    </div>
  );
}

// Setting up a programme: the method, who takes part and answers, dates and the case context.
// The method itself (the interviewer) is fixed in code. A programme is conversations only.
export function NewProgramme({ suggestedStart }: { suggestedStart: string }) {
  const t = useT().programmes;
  const locale = useLocale();
  const f = t.form;
  const router = useRouter();
  const id = useId();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [profileId, setProfileId] = useState(OFFERED_PROFILES[0].id);
  const profile = OFFERED_PROFILES.find((p) => p.id === profileId) ?? OFFERED_PROFILES[0];
  const [name, setName] = useState("");
  const [scope, setScope] = useState<Scope>("single");
  const [mode, setMode] = useState<RespondentMode>("employees");
  const [startsOn, setStartsOn] = useState(suggestedStart);
  const [endsOn, setEndsOn] = useState(addDays(suggestedStart, 18 * 7));
  const [context, setContext] = useState("");
  const [question, setQuestion] = useState("");
  const [target, setTarget] = useState("");

  const pickProfile = (next: string) => {
    const p = OFFERED_PROFILES.find((x) => x.id === next);
    if (p) setProfileId(p.id);
  };
  const pickScope = (next: Scope) => {
    setScope(next);
    // A cluster usually has one ambassador per company; one company usually asks everyone.
    setMode(next === "cluster" ? "ambassador" : "employees");
  };

  const submit = () =>
    start(async () => {
      setError(null);
      const config = { ...defaultConfig(profile), context: context || null, question: question || null, target: scope === "cluster" && target ? Number(target) : null };
      const result = await createProgrammeAction({ name, scope, respondentMode: mode, startsOn, endsOn, config });
      if (!result.ok || !result.id) return setError(result.message ?? f.errors.failed);
      router.push(`/programmes/${result.id}`);
    });

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title={f.title} meta={t.intro} />

      <Card className="flex flex-col gap-5 p-5 md:p-6">
        <Field label={f.name} htmlFor={`${id}-name`}>
          <Input id={`${id}-name`} value={name} maxLength={120} placeholder={f.namePlaceholder} onChange={(e) => setName(e.target.value)} />
        </Field>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-small font-medium text-ink-strong">{f.profile}</legend>
          <div className="flex flex-wrap gap-2">
            {OFFERED_PROFILES.map((p) => (
              <Chip key={p.id} on={p.id === profileId} onClick={() => pickProfile(p.id)}>
                {locale === "da" ? p.name.da : p.name.en}
              </Chip>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-small font-medium text-ink-strong">{f.scope}</legend>
          <div className="grid gap-2 md:grid-cols-2">
            {(["single", "cluster"] as const).map((s) => (
              <ChoiceCard key={s} on={scope === s} onClick={() => pickScope(s)}>
                <span className="flex flex-col">
                  <span className="text-body font-medium text-ink-strong">{t.scope[s]}</span>
                  <span className="text-meta text-ink-muted">{f.scopeText[s]}</span>
                </span>
              </ChoiceCard>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-small font-medium text-ink-strong">{f.respondent}</legend>
          <div className="grid gap-2 md:grid-cols-2">
            {(["employees", "ambassador"] as const).map((m) => (
              <ChoiceCard key={m} on={mode === m} onClick={() => setMode(m)}>
                <span className="flex flex-col">
                  <span className="text-body font-medium text-ink-strong">{t.mode[m]}</span>
                  <span className="text-meta text-ink-muted">{f.respondentText[m]}</span>
                </span>
              </ChoiceCard>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label={f.starts} htmlFor={`${id}-start`}>
            <Input id={`${id}-start`} type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
          </Field>
          <Field label={f.ends} htmlFor={`${id}-end`}>
            <Input id={`${id}-end`} type="date" value={endsOn} min={startsOn} onChange={(e) => setEndsOn(e.target.value)} />
          </Field>
        </div>

        {scope === "cluster" && (
          <Field label={t.flow.target} help={t.flow.targetHelp} htmlFor={`${id}-target`}>
            <Input id={`${id}-target`} type="number" inputMode="numeric" min={1} max={1000} value={target} onChange={(e) => setTarget(e.target.value)} className="max-w-[160px]" />
          </Field>
        )}

        <Field label={f.context} help={f.contextHelp} htmlFor={`${id}-context`}>
          <Textarea id={`${id}-context`} rows={3} maxLength={600} value={context} placeholder={f.contextPlaceholder} onChange={(e) => setContext(e.target.value)} />
        </Field>

        <Field label={f.question} help={f.questionHelp} htmlFor={`${id}-question`}>
          <Input id={`${id}-question`} maxLength={200} value={question} onChange={(e) => setQuestion(e.target.value)} />
        </Field>

        <p className="text-meta text-ink-subtle">
          {f.followups}: {f.followupWeeks(defaultConfig(profile).followupAfterWeeks)}
        </p>
      </Card>


      {error && (
        <p role="alert" className="text-small text-signal-danger">
          {error}
        </p>
      )}
      <div>
        <Button disabled={pending} onClick={submit}>
          {pending ? f.creating : f.create}
        </Button>
      </div>
    </div>
  );
}
