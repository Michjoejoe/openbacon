"use client";

import { useState, type FormEvent } from "react";
import type { CompanyProfile, CustomerType } from "@/lib/company-profile";
import { useT } from "@/lib/i18n/client";
import { INDUSTRIES } from "@/lib/library";
import { Button } from "../ui";

export type ProfileValue = { website: string; industry: string; summary: string; customers: string | null; picks: { id: string; why: string }[] };

/**
 * Website in, industry out. Bacon reads the public front page and suggests the industry;
 * the AI lead can always correct it, because a guess is only a guess.
 */
export function WebsiteProfile({ value, onChange }: { value: ProfileValue; onChange: (v: ProfileValue) => void }) {
  const messages = useT().onboarding;
  const t = messages.website;
  const [url, setUrl] = useState(value.website);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [example, setExample] = useState(false);

  async function read(e: FormEvent) {
    e.preventDefault();
    if (!url.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/company/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? t.couldNotRead);
      const p = body as CompanyProfile;
      setExample(p.usedExample);
      onChange({ website: p.url, industry: p.industry ?? value.industry, summary: p.summary, customers: p.customers, picks: p.picks });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.couldNotRead);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={read} className="flex flex-col gap-2">
        <label htmlFor="website" className="text-small font-medium">
          {t.label}
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="website"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={t.placeholder}
            inputMode="url"
            autoComplete="url"
            className="h-12 min-w-[220px] flex-1 rounded-md border border-line-strong bg-surface-100 px-4 text-body outline-none focus:border-ink"
          />
          <Button type="submit" disabled={busy || !url.trim()} className="h-12">
            {busy ? t.reading : value.summary ? t.readAgain : t.read}
          </Button>
        </div>
        <span className="text-meta text-ink-muted">{t.note}</span>
        {error && (
          <p role="alert" className="rounded-lg bg-signal-danger-bg px-4 py-2.5 text-small text-signal-danger">
            {error} {t.chooseBelow}
          </p>
        )}
      </form>

      {value.summary && (
        <div className="flex flex-col gap-1 rounded-lg border border-line bg-surface-050 p-4" aria-live="polite">
          <span className="text-caption font-medium">
            {t.understood}
            {example ? t.quickGuess : ""}
          </span>
          <p className="text-body leading-snug">{value.summary}</p>
          {value.customers && <span className="text-meta">{messages.customers[value.customers as CustomerType]}</span>}
        </div>
      )}

      <label className="flex flex-col gap-2 text-small font-medium">
        {t.industry}
        <select
          value={value.industry}
          onChange={(e) => onChange({ ...value, industry: e.target.value })}
          className="h-12 rounded-md border border-line-strong bg-surface-100 px-3 text-body font-normal outline-none focus:border-ink"
        >
          <option value="">{t.chooseIndustry}</option>
          {INDUSTRIES.map((i) => (
            <option key={i.id} value={i.id}>
              {messages.industries[i.id]}
            </option>
          ))}
        </select>
        <span className="text-meta font-normal text-ink-muted">{t.industryHelp}</span>
      </label>
    </div>
  );
}
