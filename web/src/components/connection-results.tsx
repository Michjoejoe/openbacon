"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { markDone, updatePlan, useStartPlan } from "@/lib/start-plan";
import { SnoutAvatar } from "./brand";
import { Badge, Button, ButtonLink } from "./ui";

type AiApp = {
  externalId: string;
  name: string;
  vendor: string;
  userCount: number;
  usersByDepartment: Record<string, number>;
  hasDataAccess: boolean;
};

type Result = {
  connector: { id: string; name: string };
  usedTestData: boolean;
  aiApps: AiApp[];
  otherAppsWithDataAccess: number;
  departments: { name: string; people: number }[];
};

type Props = {
  connector: { id: string; name: string; permissions: { scope: string; why: string }[] };
  error: string | null;
};

export function ConnectionResults({ connector, error: initialError }: Props) {
  const messages = useT().connections;
  const t = messages.results;
  const plan = useStartPlan();
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(initialError);
  const [usedDepartments, setUsedDepartments] = useState(false);

  useEffect(() => {
    if (initialError) return;
    let cancelled = false;
    fetch(`/api/connectors/${connector.id}/sync`, { method: "POST" })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? t.somethingWrong);
        return body as Result;
      })
      .then((r) => {
        if (cancelled) return;
        setResult(r);
        updatePlan((s) => ({ ...s, sources: [...new Set([...(s.sources ?? []), connector.id])] }));
        markDone("logins");
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [connector.id, initialError, t.somethingWrong]);

  if (error) {
    return (
      <main className="mx-auto flex max-w-[640px] flex-col items-start gap-5">
        <SnoutAvatar />
        <h1 className="text-page-title text-ink-strong">{t.notConnected(connector.name)}</h1>
        <p className="text-body text-ink-muted">{error}</p>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/connect/${connector.id}/start`} className="inline-flex min-h-control items-center rounded-pill bg-primary px-4 text-small font-medium text-primary-ink no-underline hover:bg-primary-hover">
            {t.tryAgain}
          </a>
          <ButtonLink href="/start" variant="secondary">
            {t.backToPlan}
          </ButtonLink>
        </div>
      </main>
    );
  }

  if (!result) {
    return (
      <main className="mx-auto flex max-w-[640px] flex-col items-center gap-4 py-16 text-center" aria-busy="true">
        <SnoutAvatar working />
        <h1 className="text-card-title">{t.sniffing(connector.name)}</h1>
        <p className="text-small text-ink-muted">{t.reading}</p>
      </main>
    );
  }

  const totalPeople = result.departments.reduce((n, d) => n + d.people, 0);
  const alreadyHave = (plan.departments?.length ?? 0) > 0;

  return (
    <main className="mx-auto flex w-full max-w-[860px] flex-col gap-8">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <Badge>{t.connectedBadge}</Badge>
          {result.usedTestData && <Badge>{t.exampleBadge}</Badge>}
        </div>
        <h1 className="text-page-title text-ink-strong">{t.found(result.aiApps.length, connector.name)}</h1>
        <p className="text-body text-ink-muted">{t.intro}</p>
      </div>

      <section aria-label={t.keyFigures} className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Figure value={result.aiApps.length} label={t.aiApps} />
        <Figure value={result.aiApps.filter((a) => a.hasDataAccess).length} label={t.readData} dot="var(--signal-danger)" />
        <Figure value={result.otherAppsWithDataAccess} label={t.otherApps} dot="var(--signal-warn)" />
        <Figure value={result.departments.length} label={t.departmentsFound} />
      </section>

      <section aria-labelledby="apps-title" className="flex flex-col gap-3">
        <h2 id="apps-title" className="text-card-title">
          {t.appsTitle}
        </h2>
        <ul className="flex flex-col gap-2">
          {result.aiApps.map((app) => {
            const deps = Object.entries(app.usersByDepartment).sort((a, b) => b[1] - a[1]);
            return (
              <li key={app.externalId} className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-line bg-surface-100 px-5 py-4">
                <div className="flex min-w-[180px] flex-1 flex-col">
                  <span className="text-card-title font-semibold">{app.name}</span>
                  <span className="text-meta text-ink-muted">{app.vendor}</span>
                </div>
                <span className="text-small">
                  <b>{app.userCount}</b> {t.people(app.userCount)}
                </span>
                <span className="min-w-[160px] flex-1 text-meta text-ink-muted">
                  {deps.length ? deps.map(([d, n]) => `${d} ${n}`).join(" · ") : t.spread}
                </span>
                {app.hasDataAccess && (
                  <Badge size="sm" className="gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-pill bg-signal-danger" aria-hidden="true" />
                    {t.readsData}
                  </Badge>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {result.departments.length > 0 && (
        <section aria-labelledby="deps-title" className="flex flex-col gap-4 rounded-xl border border-line bg-surface-100 p-6">
          <div className="flex flex-col gap-1">
            <h2 id="deps-title" className="text-card-title">
              {t.departments(result.departments.length, totalPeople)}
            </h2>
            <p className="text-small">{t.departmentsFrom(connector.name)}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {result.departments.map((d) => (
              <span key={d.name} className="rounded-pill bg-surface-100 px-3 py-1.5 text-meta font-medium">
                {d.name} <span className="text-ink-muted">{d.people}</span>
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-meta">{alreadyHave && !usedDepartments ? t.replaces : ""}</span>
            {usedDepartments ? (
              <Badge>{t.saved}</Badge>
            ) : (
              <Button
                onClick={() => {
                  updatePlan((s) => ({ ...s, departments: result.departments }));
                  markDone("departments");
                  setUsedDepartments(true);
                }}
              >
                {t.useThese}
              </Button>
            )}
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
        <details className="text-meta text-ink-muted">
          <summary className="cursor-pointer font-medium text-ink">{t.canRead}</summary>
          <ul className="mt-2 flex flex-col gap-1">
            {connector.permissions.map((p) => (
              <li key={p.scope}>
                <code className="font-mono text-caption text-ink">{p.scope}</code> · {messages.scopes[p.scope] ?? p.why}
              </li>
            ))}
          </ul>
        </details>
        <div className="flex flex-wrap gap-1">
          <Link href="/connections" className="inline-flex min-h-control items-center rounded-pill px-4 text-small font-semibold text-ink no-underline hover:bg-surface-200">
            {t.all}
          </Link>
          <Link href="/start" className="inline-flex min-h-control items-center rounded-pill px-4 text-small font-semibold text-ink no-underline hover:bg-surface-200">
            {t.startPlan}
          </Link>
        </div>
      </div>
    </main>
  );
}

// A key figure as a small card, like the dashboard. A dot marks the ones that need a look.
function Figure({ value, label, dot }: { value: number; label: string; dot?: string }) {
  return (
    <div className="glass flex flex-col gap-1.5 rounded-2xl bg-surface-100 p-5 shadow-ring-1">
      <span className="flex items-center gap-2 text-small text-ink-muted">
        {dot && value > 0 && <span className="h-2 w-2 flex-none rounded-pill" style={{ background: dot }} aria-hidden="true" />}
        {label}
      </span>
      <span className="text-kpi text-ink-strong">{value}</span>
    </div>
  );
}
