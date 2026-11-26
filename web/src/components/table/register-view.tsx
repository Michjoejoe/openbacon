"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { useFormat, useLocale, useT } from "@/lib/i18n/client";
import { useIsAdmin } from "@/lib/role-context";
import { updatePlan, useStartPlan } from "@/lib/start-plan";
import type { Tool } from "@/lib/types";
import {
  applyRegisterView,
  describeRegisterView,
  parseRegisterView,
  REGISTER_DEFAULT,
  REGISTER_PARAM_NAMES,
  RISK_ORDER,
  viewToParams,
  type RegisterView,
} from "@/lib/views";
import { Badge } from "../ui";
import { AllOption, DetailPanel, EmptyResult, FilterMenu, MenuOption, SearchBox } from "./controls";
import { ViewTabs } from "./db";
import { RegisterTable, RISK_TONE } from "./register-table";
import { ShareMenu } from "./share-menu";

// Saved views, like database tabs. Each is just a set of filters, so it is also a link.
const SAVED_VIEWS: { id: "all" | "owner" | "high" | "art50" | "personal"; view: Partial<RegisterView> }[] = [
  { id: "all", view: {} },
  { id: "owner", view: { owner: "no" } },
  { id: "high", view: { risks: ["prohibited", "high_risk"] } },
  { id: "art50", view: { risks: ["art50"] } },
  { id: "personal", view: { personal: true } },
];

const filtersOf = (v: RegisterView) => JSON.stringify({ ...v, sort: null, dir: null, q: "" });

export function RegisterViewPage({ tools: serverTools, members }: { tools: Tool[]; members: string[] }) {
  const t = useT();
  const fmt = useFormat();
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const plan = useStartPlan();
  const isAdmin = useIsAdmin();

  // Owners set in Bacon live in the browser until Supabase is connected. An empty name means removed.
  const tools = useMemo(
    () =>
      serverTools.map((tool) => {
        const override = plan.owners?.[tool.id];
        return override === undefined ? tool : { ...tool, ownerName: override || null };
      }),
    [serverTools, plan.owners],
  );

  const view = useMemo(() => parseRegisterView(new URLSearchParams(params.toString())), [params]);
  const selectedId = params.get("id");
  const result = useMemo(() => applyRegisterView(tools, view), [tools, view]);
  const departments = useMemo(() => [...new Set(tools.map((tool) => tool.team))].sort(), [tools]);
  const selected = tools.find((tool) => tool.id === selectedId) ?? null;
  const filtered = JSON.stringify(view) !== JSON.stringify({ ...REGISTER_DEFAULT, sort: view.sort, dir: view.dir });

  const go = useCallback(
    (next: Partial<RegisterView>, extra: Record<string, string | null> = {}, push = false) => {
      const p = viewToParams({ ...view, ...next }, REGISTER_DEFAULT, REGISTER_PARAM_NAMES);
      const keep = { id: selectedId, ...extra };
      for (const [k, v] of Object.entries(keep)) if (v) p.set(k, v);
      const url = p.toString() ? `${pathname}?${p}` : pathname;
      if (push) router.push(url, { scroll: false });
      else router.replace(url, { scroll: false });
    },
    [view, selectedId, pathname, router],
  );

  const sortBy = (key: RegisterView["sort"]) => go({ sort: key, dir: view.sort === key && view.dir === "desc" ? "asc" : "desc" });
  const clear = () => go({ ...REGISTER_DEFAULT, sort: view.sort, dir: view.dir });
  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  const assignOwner = (toolId: string, owner: string | null) =>
    updatePlan((p) => ({ ...p, owners: { ...(p.owners ?? {}), [toolId]: owner ?? "" } }));

  const tabs = SAVED_VIEWS.map((s) => {
    const v = { ...REGISTER_DEFAULT, ...s.view, sort: view.sort, dir: view.dir };
    const p = viewToParams(v, REGISTER_DEFAULT, REGISTER_PARAM_NAMES).toString();
    return { id: s.id, label: t.register.views[s.id], count: applyRegisterView(tools, v).rows.length, href: p ? `${pathname}?${p}` : pathname, key: filtersOf(v) };
  });
  const activeTab = tabs.find((tab) => tab.key === filtersOf(view))?.id ?? null;

  const shareParams = viewToParams(view, REGISTER_DEFAULT, REGISTER_PARAM_NAMES).toString();
  const summary = t.register.summary(result.rows.length, result.withoutOwner, fmt.dkk(result.monthlyCost));
  const missing = tools.filter((tool) => !tool.ownerName).length;
  const col = t.register.columns;

  return (
    <main className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex max-w-2xl flex-col gap-2">
          <h1 className="text-page-title font-semibold leading-tight">{t.register.title}</h1>
          <p className="text-body text-ink-muted">{t.register.intro(tools.length, missing)}</p>
        </div>
        <ShareMenu
          content={{
            livePath: `/share/register${shareParams ? `?${shareParams}` : ""}`,
            title: t.register.title,
            subtitle: describeRegisterView(view, locale),
            summary,
            header: [col.tool, col.vendor, t.ideas.table.department, t.ideas.table.owner, col.risk, col.source, col.users, col.costMonthDkk],
            rows: result.rows.map((tool) => [
              tool.name,
              tool.vendor,
              tool.team,
              tool.ownerName ?? t.ideas.table.noOwner,
              t.risk[tool.riskClass],
              tool.sources.map((s) => t.source[s]).join(" + "),
              tool.userCount,
              tool.monthlyCost,
            ]),
            fileName: "bacon-ai-register",
          }}
        />
      </div>

      <div className="flex flex-col gap-3">
        <ViewTabs tabs={tabs} active={activeTab} />
        <div className="flex flex-wrap items-center gap-1">
          <SearchBox value={view.q} onChange={(q) => go({ q })} placeholder={t.register.search} />
          <FilterMenu label={col.risk} summary={view.risks.length ? view.risks.map((r) => t.risk[r]).join(", ") : null}>
            <AllOption label={t.register.allRiskClasses} checked={view.risks.length === 0} onSelect={() => go({ risks: [] })} />
            {RISK_ORDER.map((r) => (
              <MenuOption key={r} checked={view.risks.includes(r)} onChange={() => go({ risks: toggle(view.risks, r) })}>
                {t.risk[r]}
              </MenuOption>
            ))}
          </FilterMenu>
          <FilterMenu label={t.ideas.table.department} summary={view.depts.length ? (view.depts.length === 1 ? view.depts[0] : t.ideas.table.selected(view.depts.length)) : null}>
            <AllOption label={t.ideas.table.allDepartments} checked={view.depts.length === 0} onSelect={() => go({ depts: [] })} />
            {departments.map((d) => (
              <MenuOption key={d} checked={view.depts.includes(d)} onChange={() => go({ depts: toggle(view.depts, d) })}>
                {d}
              </MenuOption>
            ))}
          </FilterMenu>
          {filtered && (
            <button type="button" onClick={clear} className="min-h-control cursor-pointer rounded-pill px-3 text-small font-medium text-ink-muted hover:bg-surface-200 hover:text-ink">
              {t.ideas.table.reset}
            </button>
          )}
        </div>
      </div>

      {result.rows.length === 0 ? (
        <EmptyResult what={t.register.what} onClear={clear} />
      ) : (
        <RegisterTable
          rows={result.rows}
          view={view}
          onSort={sortBy}
          onOpen={(id) => go({}, { id }, true)}
          selectedId={selectedId}
          members={members}
          onAssignOwner={isAdmin ? assignOwner : undefined}
        />
      )}

      {selected && (
        <DetailPanel title={selected.name} onClose={() => go({}, { id: null })}>
          <ToolDetail tool={selected} />
        </DetailPanel>
      )}
    </main>
  );
}

function ToolDetail({ tool: t }: { tool: Tool }) {
  const m = useT();
  const fmt = useFormat();
  const d = m.register.detail;
  const [copied, setCopied] = useState(false);
  const next = !t.ownerName
    ? d.next.owner
    : t.riskClass === "high_risk" || t.riskClass === "prohibited"
      ? d.next.highRisk
      : t.riskClass === "art50"
        ? d.next.art50
        : t.paymentCount > 1
          ? d.next.bundle
          : d.next.nothing;

  return (
    <>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Badge tone={RISK_TONE[t.riskClass]}>{m.risk[t.riskClass]}</Badge>
          <Badge>{t.team}</Badge>
        </div>
        <h2 className="text-card-title">{t.name}</h2>
        <p className="text-body text-ink-muted">{t.vendor}</p>
      </div>
      <dl className="grid grid-cols-2 gap-4 border-t border-line-strong pt-5">
        <div>
          <dt className="text-meta text-ink-muted">{d.cost}</dt>
          <dd className="m-0 text-page-title font-semibold leading-tight tracking-[-0.04em]">{t.monthlyCost ? fmt.dkk(t.monthlyCost) : m.register.free}</dd>
          <dd className="m-0 text-meta text-ink-muted">{t.monthlyCost ? d.aMonthAYear(fmt.dkk(t.monthlyCost * 12)) : d.noPayments}</dd>
        </div>
        <div>
          <dt className="text-meta text-ink-muted">{m.register.columns.users}</dt>
          <dd className="m-0 text-page-title font-semibold leading-tight tracking-[-0.04em]">{fmt.number(t.userCount)}</dd>
          <dd className="m-0 text-meta text-ink-muted">{d.foundIn(fmt.list(t.sources.map((s) => m.source[s].toLowerCase())))}</dd>
        </div>
      </dl>
      <div className="flex flex-col gap-1 rounded-lg border border-line bg-surface-100 p-4">
        <span className="text-meta text-ink-muted">{d.whyRisk}</span>
        <span className="text-body">{t.riskReason}</span>
      </div>
      <div className="flex flex-col gap-1 rounded-lg border border-line bg-surface-100 p-4">
        <span className="text-meta text-ink-muted">{m.ideas.table.owner}</span>
        <span className="font-semibold">{t.ownerName ?? m.ideas.table.noOwnerYet}</span>
      </div>
      {(t.paymentCount > 1 || t.personalData || t.hrFlag || t.hasDataAccess) && (
        <ul className="flex flex-col gap-1.5 text-small">
          {t.paymentCount > 1 && <li>· {d.paidOnCards(t.paymentCount)}</li>}
          {t.hasDataAccess && <li>· {d.dataAccess}</li>}
          {t.personalData && <li>· {d.personalData}</li>}
          {t.hrFlag && <li>· {d.hr}</li>}
        </ul>
      )}
      <div className="flex flex-col gap-1 rounded-lg border border-line bg-surface-050 p-4">
        <span className="text-meta font-medium">{m.ideas.table.nextStep}</span>
        <span className="text-body">{next}</span>
      </div>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(window.location.href);
            setCopied(true);
          } catch {
            setCopied(false);
          }
        }}
        className="flex min-h-control cursor-pointer items-center justify-center gap-2 rounded-md border border-line bg-surface-100 px-4 text-small font-semibold"
      >
        {copied ? d.linkCopied : d.copyLink}
      </button>
    </>
  );
}
