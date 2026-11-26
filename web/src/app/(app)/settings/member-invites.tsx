"use client";

import { useState, useTransition } from "react";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui";
import { useT } from "@/lib/i18n/client";
import { answerJoinRequest, createInvite } from "./actions";

export type JoinRequest = { id: string; name: string; email: string };

/** For admins: a link to invite someone, and people who asked to join. */
export function MemberInvites({ requests }: { requests: JoinRequest[] }) {
  const [role, setRole] = useState<"viewer" | "admin">("viewer");
  const [link, setLink] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const s = useT().settings;
  const t = s.invites;

  const create = () =>
    start(async () => {
      setMessage(null);
      const result = await createInvite(role);
      if (result.url) setLink(result.url);
      else setMessage(result.message ?? s.failed);
    });

  const answer = (id: string, approve: boolean) =>
    start(async () => {
      const result = await answerJoinRequest(id, approve);
      if (!result.ok) setMessage(result.message ?? s.failed);
    });

  return (
    <div className="mt-5 flex flex-col gap-4 border-t border-line pt-5">
      {requests.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-body font-semibold">{t.askedToJoin}</h3>
          <ul className="flex flex-col">
            {requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3 last:border-b-0">
                <div className="flex min-w-0 flex-col">
                  <span className="text-small font-semibold">{r.name}</span>
                  <span className="truncate text-meta text-ink-muted">{r.email}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Button disabled={pending} onClick={() => answer(r.id, true)}>
                    {t.letIn}
                  </Button>
                  <button type="button" disabled={pending} onClick={() => answer(r.id, false)} className="min-h-control cursor-pointer px-2 text-small font-medium underline">
                    {t.decline}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h3 className="text-body font-semibold">{t.inviteTitle}</h3>
          <p className="text-small text-ink-muted">{t.inviteBody}</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-meta font-medium text-ink-muted">
            {t.role}
            <select value={role} onChange={(e) => setRole(e.target.value as "viewer" | "admin")} className="h-11 rounded-md border border-line-strong bg-surface-100 px-3 text-small text-ink outline-none focus:border-ink">
              <option value="viewer">{s.roles.viewer}</option>
              <option value="admin">{s.roles.admin}</option>
            </select>
          </label>
          <Button disabled={pending} onClick={create}>
            {t.create}
          </Button>
        </div>
        {link && (
          <div className="flex flex-col gap-3 rounded-lg bg-surface-100 p-3 sm:flex-row sm:items-center sm:justify-between">
            <code className="min-w-0 break-all text-meta">{link}</code>
            <CopyButton text={link} label={t.copyLink} copiedLabel={t.copied} failedLabel={t.copyFailed} />
          </div>
        )}
        {message && (
          <p role="alert" className="text-small font-medium">
            {message}
          </p>
        )}
      </section>
    </div>
  );
}
