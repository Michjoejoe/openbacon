"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { addCompanyAction, shareAction } from "@/app/(app)/programmes/actions";
import { useT } from "@/lib/i18n/client";
import { CopyButton } from "../copy-button";
import { Button, Card, Input } from "../ui";

/** Adds a company to a cluster. It gets its own organisation and an admin invite. */
export function AddCompanyForm({ programmeId }: { programmeId: string }) {
  const all = useT().programmes;
  const t = all.detail;
  const router = useRouter();
  const id = useId();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const empty = { name: "", contactName: "", contactEmail: "", cohort: "", track: "" };
  const [form, setForm] = useState(empty);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      setError(null);
      const result = await addCompanyAction(programmeId, form);
      if (!result.ok) return setError(result.message ?? null);
      setForm(empty);
      router.refresh();
    });
  };

  const fields = [
    ["name", t.companyName, "text", ""],
    ["contactName", t.contactName, "text", ""],
    ["contactEmail", t.contactEmail, "email", all.flow.invite.emailHelp],
    ["cohort", t.cohortLabel, "text", all.flow.cohortHelp],
    ["track", t.trackLabel, "text", all.flow.trackHelp],
  ] as const;

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {fields.map(([key, label, type, help]) => (
          <div key={key} className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-${key}`} className="text-meta font-medium text-ink-muted">
              {label}
            </label>
            <Input id={`${id}-${key}`} type={type} required={key === "name" || key === "contactEmail"} aria-describedby={help ? `${id}-${key}-help` : undefined} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            {help && (
              <span id={`${id}-${key}-help`} className="text-meta text-ink-subtle">
                {help}
              </span>
            )}
          </div>
        ))}
        <Button type="submit" disabled={pending || !form.name.trim() || !form.contactEmail.trim()} className="md:col-span-2 md:justify-self-start lg:col-span-3">
          {t.add}
        </Button>
      </form>
      {error && (
        <p role="alert" className="text-small text-signal-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** The project group's read-only link: create, copy, replace or stop it. */
export function ShareControl({ programmeId, url }: { programmeId: string; url: string | null }) {
  const t = useT().programmes.detail;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (on: boolean) =>
    start(async () => {
      setError(null);
      const result = await shareAction(programmeId, on);
      if (!result.ok) setError(result.message ?? null);
      else router.refresh();
    });

  return (
    <Card as="section" className="flex flex-col gap-3 p-5 md:p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-card-title text-ink-strong">{t.share}</h2>
        <p className="text-meta text-ink-subtle">{t.shareHelp}</p>
      </div>
      {url ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <a href={url} target="_blank" rel="noopener" className="min-w-0 max-w-full flex-1 truncate text-small text-ink underline">
              {url}
            </a>
            <CopyButton text={url} label={t.copy} copiedLabel={t.copied} failedLabel={t.copyFailed} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" disabled={pending} onClick={() => run(true)}>
              {t.shareNew}
            </Button>
            <Button variant="ghost" disabled={pending} onClick={() => run(false)}>
              {t.shareOff}
            </Button>
            <span className="text-meta text-ink-subtle">{t.shareOffNote}</span>
          </div>
        </div>
      ) : (
        <Button variant="secondary" className="self-start" disabled={pending} onClick={() => run(true)}>
          {t.shareOn}
        </Button>
      )}
      {error && (
        <p role="alert" className="text-small text-signal-danger">
          {error}
        </p>
      )}
    </Card>
  );
}
