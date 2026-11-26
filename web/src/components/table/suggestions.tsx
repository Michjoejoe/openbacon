"use client";

import Link from "next/link";
import { useFormat, useT } from "@/lib/i18n/client";
import { industryLabel, suggestFor } from "@/lib/library";
import { useIsAdmin } from "@/lib/role-context";
import { updatePlan, useStartPlan } from "@/lib/start-plan";
import { Badge, Button } from "../ui";

/**
 * Ideas companies like this one start with, from the website and industry. They're
 * suggestions to test, not evidence: adding one puts it in the list as "not asked yet".
 */
export function Suggestions({ existing }: { existing: string[] }) {
  const t = useT();
  const fmt = useFormat();
  const plan = useStartPlan();
  const isAdmin = useIsAdmin();
  const industry = plan.company?.industry;
  const exclude = [...existing, ...(plan.addedIdeas ?? []), ...(plan.dismissedIdeas ?? [])];
  const list = industry || plan.profile?.picks?.length
    ? suggestFor({ industry, departments: plan.departments ?? [], picks: plan.profile?.picks, exclude, limit: 3 })
    : [];

  if (!isAdmin) return null;

  if (!industry) {
    return (
      <section aria-label={t.ideas.suggestions.label} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface-050 px-4 py-3">
        <div className="flex flex-col gap-0.5">
          <b className="text-small">{t.ideas.suggestions.noSiteTitle}</b>
          <span className="text-meta">{t.ideas.suggestions.noSiteBody}</span>
        </div>
        <Link
          href="/settings#organisation"
          className="inline-flex min-h-control items-center rounded-md bg-primary px-3.5 text-small font-medium text-primary-ink no-underline"
        >
          {t.ideas.suggestions.addSite}
        </Link>
      </section>
    );
  }

  if (list.length === 0) return null;

  return (
    <section aria-labelledby="suggested-title" className="flex flex-col gap-3 rounded-xl border border-line bg-surface-100 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 id="suggested-title" className="text-card-title">
            {t.ideas.suggestions.title(industryLabel(industry).toLowerCase())}
          </h2>
          <span className="text-meta text-ink-muted">{t.ideas.suggestions.intro}</span>
        </div>
        <Link href="/settings#organisation" className="text-meta font-semibold text-ink underline underline-offset-2">
          {t.ideas.suggestions.changeIndustry}
        </Link>
      </div>
      <ul className="grid gap-3 md:grid-cols-3">
        {list.map((s) => (
          <li key={s.entry.id} className="flex flex-col gap-3 rounded-lg bg-surface-100 p-4">
            <div className="flex flex-col gap-1.5">
              <Badge className="self-start">{s.department}</Badge>
              <span className="text-card-title font-semibold leading-tight">{s.entry.title}</span>
              <span className="text-meta leading-snug text-ink-muted">{s.why}.</span>
            </div>
            <p className="text-meta leading-snug">
              {s.hoursPerYear
                ? t.ideas.suggestions.typicalYear(fmt.number(s.hoursPerYear[0]), fmt.number(s.hoursPerYear[1]), s.people, s.department)
                : t.ideas.suggestions.typicalWeek(s.entry.hoursPerPerson[0], s.entry.hoursPerPerson[1])}
            </p>
            {s.entry.riskNote && <p className="rounded-lg bg-signal-warn-bg px-3 py-2 text-caption leading-snug text-signal-warn">{s.entry.riskNote}</p>}
            <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => updatePlan((p) => ({ ...p, dismissedIdeas: [...new Set([...(p.dismissedIdeas ?? []), s.entry.id])] }))}
                className="min-h-control cursor-pointer rounded-pill px-3 text-meta font-medium text-ink-muted hover:bg-surface-200 hover:text-ink"
              >
                {t.ideas.suggestions.notRelevant}
              </button>
              <Button onClick={() => updatePlan((p) => ({ ...p, addedIdeas: [...new Set([...(p.addedIdeas ?? []), s.entry.id])] }))}>{t.ideas.suggestions.add}</Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
