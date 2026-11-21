"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { startPilot } from "@/app/(app)/ideas/actions";
import { useLocale, useT } from "@/lib/i18n/client";
import { rankUseCases, whyFirst, type Ranked } from "@/lib/priority";
import { useStartPlan } from "@/lib/start-plan";
import type { UseCase } from "@/lib/types";
import { Button } from "../ui";

export type OwnerOption = { id: string; name: string };

/** What to do first. Empty until people have named something. */
export function TopThree({ useCases, owners, onOpen }: { useCases: UseCase[]; owners: OwnerOption[]; onOpen?: (id: string) => void }) {
  const t = useT();
  const locale = useLocale();
  const plan = useStartPlan();
  const top = useMemo(() => rankUseCases(useCases, plan.goals ?? [], locale).slice(0, 3), [useCases, plan.goals, locale]);
  if (!top.length) return null;
  return (
    <section aria-labelledby="top-three" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="top-three" className="text-card-title">
          {t.ideas.top.title}
        </h2>
      </div>
      <ol className="grid gap-3 md:grid-cols-3">
        {top.map((item, i) => (
          <TopCard key={item.useCase.id} item={item} rank={i + 1} owners={owners} onOpen={onOpen} />
        ))}
      </ol>
    </section>
  );
}

function TopCard({ item, rank, owners, onOpen }: { item: Ranked; rank: number; owners: OwnerOption[]; onOpen?: (id: string) => void }) {
  const { useCase: u, caution } = item;
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [choosing, setChoosing] = useState(false);
  const [owner, setOwner] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const confirm = () =>
    start(async () => {
      const result = await startPilot(u.id, owner);
      if (!result.ok) {
        setError(result.message ?? t.ideas.table.didntWork);
        return;
      }
      router.refresh();
    });

  return (
    <li className="glass flex flex-col gap-3 rounded-2xl bg-surface-100 p-5 shadow-ring-1">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-tint-docs text-meta font-semibold text-accent-docs" aria-hidden="true">
        {rank}
      </span>
      <div className="flex flex-1 flex-col gap-1.5">
        <h3 className="text-card-title leading-snug text-ink-strong">{u.title}</h3>
        <p className="text-meta leading-snug text-ink-muted">{whyFirst(u, locale)}</p>
        {caution && <p className="mt-1 rounded-lg bg-signal-warn-bg px-3 py-2 text-meta leading-snug text-signal-warn">{caution}</p>}
      </div>
      {error && (
        <p role="alert" className="text-small font-medium">
          {error}
        </p>
      )}
      {owners.length > 0 && choosing ? (
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1 text-meta font-medium text-ink-muted">
            {t.ideas.top.whoOwns}
            <select value={owner} onChange={(e) => setOwner(e.target.value)} className="h-11 w-full rounded-lg border border-line-control bg-surface-200 px-3 text-body text-ink-strong outline-none focus:border-ink-strong">
              <option value="">{t.ideas.top.chooseOwner}</option>
              {owners.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
          <Button disabled={!owner || pending} onClick={confirm}>
            {pending ? t.ideas.top.starting : t.ideas.top.startPilot}
          </Button>
        </div>
      ) : owners.length > 0 ? (
        <Button onClick={() => setChoosing(true)} className="self-start">
          {t.ideas.top.startPilot}
        </Button>
      ) : onOpen ? (
        <Button variant="secondary" onClick={() => onOpen(u.id)} className="self-start">
          {t.ideas.top.seeDetails}
        </Button>
      ) : null}
    </li>
  );
}
