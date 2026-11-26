"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteIdea, mergeIdea, saveIdea, type IdeaResult } from "@/app/(app)/ideas/actions";
import { useT } from "@/lib/i18n/client";
import type { UseCase, UseCaseStatus } from "@/lib/types";
import { Button } from "../ui";

const fieldClass = "w-full rounded-md border border-line-strong bg-surface-100 px-3 text-body text-ink outline-none focus:border-ink";
const STATUSES: UseCaseStatus[] = ["new", "stopped", "rejected"];

/** For admins, in the detail panel: fix what grouping got wrong, merge doubles, remove noise. */
export function IdeaEditor({ idea, others, teams, onDone }: { idea: UseCase; others: UseCase[]; teams: string[]; onDone: () => void }) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [title, setTitle] = useState(idea.title);
  const [description, setDescription] = useState(idea.description);
  const [team, setTeam] = useState(teams.includes(idea.team) ? idea.team : "");
  const [status, setStatus] = useState<UseCaseStatus>(STATUSES.includes(idea.status) ? idea.status : "new");
  const [mergeInto, setMergeInto] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const run = (action: () => Promise<IdeaResult>, saved: string | null) =>
    start(async () => {
      const result = await action();
      if (!result.ok) {
        setMessage(result.message ?? t.ideas.table.didntWork);
        return;
      }
      setMessage(saved);
      router.refresh();
      if (!saved) onDone();
    });

  const lockedStatus = !STATUSES.includes(idea.status);

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface-100 p-4">
      <h3 className="text-body font-semibold">{t.ideas.editor.title}</h3>
      <label className="flex flex-col gap-1 text-meta font-medium text-ink-muted">
        {t.ideas.editor.name}
        <input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} className={`${fieldClass} h-11`} />
      </label>
      <label className="flex flex-col gap-1 text-meta font-medium text-ink-muted">
        {t.ideas.editor.description}
        <textarea value={description} maxLength={500} rows={3} onChange={(e) => setDescription(e.target.value)} className={`${fieldClass} resize-none py-2`} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-meta font-medium text-ink-muted">
          {t.ideas.table.department}
          <select value={team} onChange={(e) => setTeam(e.target.value)} className={`${fieldClass} h-11`}>
            <option value="">{teams.includes(idea.team) ? t.ideas.editor.choose : idea.team}</option>
            {teams.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-meta font-medium text-ink-muted">
          {t.ideas.table.status}
          <select value={status} disabled={lockedStatus} onChange={(e) => setStatus(e.target.value as UseCaseStatus)} className={`${fieldClass} h-11`}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {t.status[s]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="text-meta text-ink-muted">{t.ideas.editor.pilotNote}</p>
      <div className="flex items-center gap-3">
        <Button disabled={pending || !title.trim()} onClick={() => run(() => saveIdea(idea.id, { title, description, team: team || null, status: lockedStatus ? null : status }), t.common.saved)}>
          {t.common.save}
        </Button>
        {message && (
          <span role="status" className="text-small font-medium">
            {message}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-2 border-t border-line pt-3">
        <label className="flex flex-col gap-1 text-meta font-medium text-ink-muted">
          {t.ideas.editor.sameAs}
          <select value={mergeInto} onChange={(e) => setMergeInto(e.target.value)} className={`${fieldClass} h-11`}>
            <option value="">{t.ideas.editor.chooseMerge}</option>
            {others
              .filter((u) => u.id !== idea.id)
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.title}
                </option>
              ))}
          </select>
        </label>
        <Button variant="secondary" disabled={pending || !mergeInto} className="self-start" onClick={() => run(() => mergeIdea(idea.id, mergeInto), null)}>
          {t.ideas.editor.merge}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
        {confirming ? (
          <>
            <Button variant="secondary" disabled={pending} onClick={() => run(() => deleteIdea(idea.id), null)}>
              {t.ideas.editor.confirmDelete}
            </Button>
            <button type="button" onClick={() => setConfirming(false)} className="min-h-control cursor-pointer text-small font-medium underline">
              {t.ideas.editor.keep}
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="min-h-control cursor-pointer text-small font-medium underline">
            {t.ideas.editor.delete}
          </button>
        )}
      </div>
    </section>
  );
}
