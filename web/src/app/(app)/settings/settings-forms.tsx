"use client";

import { useActionState, useState, useTransition, type ReactNode } from "react";
import { Badge, Button, Input, Select } from "@/components/ui";
import type { AccountMember, AccountOrg } from "@/lib/account";
import { useLocale, useT } from "@/lib/i18n/client";
import { LANGUAGE_NAMES, UI_LOCALES } from "@/lib/i18n/locales";
import { changeMember, saveOrganisation, savePrivacy, saveProfile, type SaveState } from "./actions";

const idle: SaveState = { status: "idle" };
const COUNTRY_CODES = ["DK", "SE", "NO", "FI"] as const;
// The organisation's language: what employees read. Values match organizations.locale.
const ORG_LOCALES = ["da", "sv", "no", "fi", "en"] as const;

function Field({ label, htmlFor, help, children }: { label: string; htmlFor: string; help?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-meta font-medium text-ink-muted">
        {label}
      </label>
      {children}
      {help && <p className="text-meta text-ink-muted">{help}</p>}
    </div>
  );
}

function Result({ state }: { state: SaveState }) {
  const t = useT();
  if (state.status === "idle") return null;
  return (
    <p role={state.status === "error" ? "alert" : "status"} className="text-small font-medium">
      {state.status === "saved" ? t.common.saved : state.message}
    </p>
  );
}

function SaveRow({ state, pending, label }: { state: SaveState; pending: boolean; label?: string }) {
  const t = useT();
  return (
    <div className="flex items-center gap-3">
      <Button type="submit" disabled={pending}>
        {pending ? t.settings.saving : (label ?? t.common.save)}
      </Button>
      <Result state={state} />
    </div>
  );
}

export function ProfileForm({ name, email, role }: { name: string; email: string; role: "admin" | "viewer" }) {
  const [state, action, pending] = useActionState(saveProfile, idle);
  const locale = useLocale();
  const t = useT();
  const s = t.settings;
  return (
    <form action={action} className="flex max-w-md flex-col gap-4">
      <Field label={s.profile.name} htmlFor="profile-name">
        <Input id="profile-name" name="name" defaultValue={name} maxLength={80} required autoComplete="name" />
      </Field>
      <Field label={s.profile.email} htmlFor="profile-email" help={s.profile.emailHelp}>
        <Input id="profile-email" value={email} disabled readOnly />
      </Field>
      <Field label={s.profile.role} htmlFor="profile-role" help={role === "admin" ? s.profile.roleHelpAdmin : t.common.onlyAdmin}>
        <Select id="profile-role" name="role" defaultValue={role} disabled={role !== "admin"}>
          <option value="admin">{s.profile.roleAdmin}</option>
          <option value="viewer">{s.roles.viewer}</option>
        </Select>
      </Field>
      <Field label={t.language.label} htmlFor="profile-language" help={t.language.help}>
        <Select id="profile-language" name="language" defaultValue={locale}>
          {UI_LOCALES.map((l) => (
            <option key={l} value={l} lang={l}>
              {LANGUAGE_NAMES[l]}
            </option>
          ))}
        </Select>
      </Field>
      <SaveRow state={state} pending={pending} />
    </form>
  );
}

export function OrganisationForm({ org, canEdit }: { org: AccountOrg; canEdit: boolean }) {
  const [state, action, pending] = useActionState(saveOrganisation, idle);
  const t = useT();
  const o = t.settings.org;
  return (
    <form action={action} className="flex max-w-md flex-col gap-4">
      <fieldset disabled={!canEdit} className="flex flex-col gap-4">
        <Field label={o.name} htmlFor="org-name">
          <Input id="org-name" name="name" defaultValue={org.name} maxLength={120} required autoComplete="organization" />
        </Field>
        <Field label={o.employees} htmlFor="org-size">
          <Input id="org-size" name="size" type="number" min={1} step={1} defaultValue={org.size ?? ""} />
        </Field>
        <Field label={o.country} htmlFor="org-country">
          <Select id="org-country" name="country" defaultValue={org.country}>
            {COUNTRY_CODES.map((c) => (
              <option key={c} value={c}>
                {o.countries[c]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={o.language} htmlFor="org-locale" help={o.languageHelp}>
          <Select id="org-locale" name="locale" defaultValue={org.locale}>
            {ORG_LOCALES.map((l) => (
              <option key={l} value={l}>
                {o.languages[l]}
              </option>
            ))}
          </Select>
        </Field>
      </fieldset>
      <Field label={o.region} htmlFor="org-region" help={o.regionHelp}>
        <Input id="org-region" value={o.regionValue} disabled readOnly />
      </Field>
      {canEdit ? <SaveRow state={state} pending={pending} /> : <p className="text-small text-ink-muted">{t.common.onlyAdmin}</p>}
    </form>
  );
}

export function MemberList({ members, canEdit }: { members: AccountMember[]; canEdit: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const s = useT().settings;

  const change = (id: string, to: "admin" | "viewer" | "remove") =>
    start(async () => {
      setError(null);
      setConfirming(null);
      const result = await changeMember(id, to);
      if (result.status === "error") setError(result.message ?? s.didNotWork);
    });

  return (
    <>
      <ul className="flex flex-col">
        {members.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3 last:border-b-0">
            <div className="flex min-w-0 flex-col">
              <span className="text-small font-semibold">
                {m.name}
                {m.isYou ? <span className="font-normal text-ink-muted">{s.members.you}</span> : null}
              </span>
              {m.email && <span className="truncate text-meta text-ink-muted">{m.email}</span>}
            </div>
            {canEdit && !m.isYou ? (
              <div className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor={`role-${m.id}`}>
                  {s.members.roleFor(m.name)}
                </label>
                <select
                  id={`role-${m.id}`}
                  value={m.role}
                  disabled={pending}
                  onChange={(e) => change(m.id, e.target.value as "admin" | "viewer")}
                  className="h-11 rounded-md border border-line-strong bg-surface-100 px-3 text-small text-ink outline-none focus:border-ink"
                >
                  <option value="admin">{s.roles.admin}</option>
                  <option value="viewer">{s.roles.viewer}</option>
                </select>
                {confirming === m.id ? (
                  <>
                    <Button variant="secondary" disabled={pending} onClick={() => change(m.id, "remove")}>
                      {s.members.confirmRemove}
                    </Button>
                    <button type="button" onClick={() => setConfirming(null)} className="min-h-control cursor-pointer px-2 text-small font-medium underline">
                      {s.members.keep}
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={() => setConfirming(m.id)} aria-label={s.members.removeName(m.name)} className="min-h-control cursor-pointer px-2 text-small font-medium underline">
                    {s.members.remove}
                  </button>
                )}
              </div>
            ) : (
              <Badge>{s.roles[m.role]}</Badge>
            )}
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-3 text-small font-medium">
          {error}
        </p>
      )}
    </>
  );
}

export function PrivacyForm({ minGroupSize, canEdit }: { minGroupSize: number; canEdit: boolean }) {
  const [state, action, pending] = useActionState(savePrivacy, idle);
  const p = useT().settings.privacy;
  return (
    <form action={action} className="mt-5 flex max-w-md flex-col gap-4 border-t border-line pt-5">
      <Field label={p.minGroup} htmlFor="min-group" help={p.minGroupHelp}>
        <Input id="min-group" name="minGroupSize" type="number" min={5} max={50} step={1} defaultValue={minGroupSize} disabled={!canEdit} />
      </Field>
      {canEdit && <SaveRow state={state} pending={pending} />}
    </form>
  );
}
