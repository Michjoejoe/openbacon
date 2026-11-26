"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { renewInvitesAction, setContactAction } from "@/app/(app)/programmes/actions";
import { useT } from "@/lib/i18n/client";
import { Button, Input } from "../ui";

/** Renews invitations: the same link gets 30 more days. */
export function useRenew(programmeId: string) {
  const t = useT();
  const f = t.programmes.flow.invite;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [note, setNote] = useState<{ text: string; failed: boolean } | null>(null);
  const renew = (orgIds: string[]) =>
    start(async () => {
      setNote(null);
      const r = await renewInvitesAction(programmeId, orgIds).catch(() => null);
      if (!r?.ok) return setNote({ text: r?.message ?? t.common.couldNotSave, failed: true });
      setNote({ text: [r.renewed ? f.renewed(r.renewed) : "", r.skipped ? f.skipped(r.skipped) : ""].filter(Boolean).join(" "), failed: !r.renewed });
      router.refresh();
    });
  const changeContact = (orgId: string, name: string, email: string, onDone: () => void) =>
    start(async () => {
      setNote(null);
      const r = await setContactAction(programmeId, orgId, name, email).catch(() => null);
      if (!r?.ok) return setNote({ text: r?.message ?? t.common.couldNotSave, failed: true });
      setNote({ text: f.changed, failed: false });
      onDone();
      router.refresh();
    });
  return { pending, note, renew, changeContact };
}

/** On a company's page: renew its invitation, or correct who it is for. */
export function ManageInvite({ programmeId, orgId, contactName, contactEmail }: { programmeId: string; orgId: string; contactName: string | null; contactEmail: string | null }) {
  const f = useT().programmes.flow.invite;
  const id = useId();
  const { pending, note, renew, changeContact } = useRenew(programmeId);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(contactName ?? "");
  const [email, setEmail] = useState(contactEmail ?? "");
  return (
    <div className="flex flex-col gap-3">
      {editing ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            changeContact(orgId, name, email, () => setEditing(false));
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-name`} className="text-meta font-medium text-ink-muted">
                {f.name}
              </label>
              <Input id={`${id}-name`} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-email`} className="text-meta font-medium text-ink-muted">
                {f.email}
              </label>
              <Input id={`${id}-email`} type="email" required value={email} maxLength={200} aria-describedby={`${id}-help`} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>
          <p id={`${id}-help`} className="text-meta text-ink-subtle">
            {f.emailHelp} {f.changeHelp}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="secondary" disabled={pending || !email.trim()}>
              {f.save}
            </Button>
            <Button variant="ghost" onClick={() => setEditing(false)}>
              {f.cancel}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" disabled={pending} onClick={() => renew([orgId])}>
            {f.renew}
          </Button>
          <Button variant="ghost" disabled={pending} onClick={() => setEditing(true)}>
            {f.change}
          </Button>
        </div>
      )}
      {note && (
        <p role={note.failed ? "alert" : "status"} className={`text-small ${note.failed ? "text-signal-danger" : "text-ink"}`}>
          {note.text}
        </p>
      )}
    </div>
  );
}
