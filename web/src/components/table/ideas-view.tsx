"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { mergeBrief, useBriefEdits } from "@/lib/brief-store";
import { useFormat, useLocale, useT } from "@/lib/i18n/client";
import { briefs } from "@/lib/demo-data";
import { modelById } from "@/lib/models";
import { alreadyHave, ideaFromLibrary } from "@/lib/library";
import { useIsAdmin } from "@/lib/role-context";
import { updatePlan, useStartPlan } from "@/lib/start-plan";
import { builderLabel, economics, roundEstimate, SECTION_IDS } from "@/lib/use-case-brief";
import type { MappingProgress } from "@/lib/mapping/types";
import type { UseCase } from "@/lib/types";
import {
  applyIdeasView,
  describeIdeasView,
  IDEA_STATUSES,
  IDEAS_DEFAULT,
  IDEAS_PARAM_NAMES,
  parseIdeasView,
  viewToParams,
  type IdeasView,
} from "@/lib/views";
import { Badge, ButtonLink } from "../ui";
import { IdeaEditor } from "./idea-editor";
import { TopThree, type OwnerOption } from "./top-three";
import { AllOption, CountTabs, DetailPanel, EmptyResult, FilterMenu, MenuOption, ResultLine, SearchBox } from "./controls";
import { IdeasTable, StatusPill } from "./ideas-table";
import { ShareMenu } from "./share-menu";
import { Suggestions } from "./suggestions";

function MappingStatus({ progress, ideas }: { progress: MappingProgress; ideas: number }) {
  const t = useT();
  const answered = progress.teams.filter((team) => team.responses > 0).length;
  const waiting = progress.minGroupSize - progress.responses;
  return (
    <p className="text-meta text-ink-muted">
      {t.ideas.mapping.status(progress.responses, progress.people || null, answered, ideas)}
      {waiting > 0 ? t.ideas.mapping.waiting(waiting) : ""}
    </p>
  );
}

export function IdeasViewPage({
  useCases: fromInterviews,
  progress = null,
  editable = false,
  owners = [],
}: {
  useCases: UseCase[];
  progress?: MappingProgress | null;
  // True when these are the organisation's own rows and the viewer is an admin.
  editable?: boolean;
  owners?: OwnerOption[];
}) {
  const t = useT();
  const fmt = useFormat();
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const view = useMemo(() => parseIdeasView(new URLSearchParams(params.toString())), [params]);
  const selectedId = params.get("id");

  // Ideas the AI lead added from the starter library sit alongside the ones from interviews.
  const plan = useStartPlan();
  const useCases = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const added = (plan.addedIdeas ?? [])
      .map((id) => ideaFromLibrary(id, plan.departments ?? [], today))
      .filter((u): u is UseCase => u !== null);
    return [...fromInterviews, ...added];
  }, [fromInterviews, plan.addedIdeas, plan.departments]);
  const result = useMemo(() => applyIdeasView(useCases, view), [useCases, view]);
  const departments = useMemo(() => [...new Set(useCases.map((u) => u.team))].sort(), [useCases]);
  const maxHours = Math.max(...useCases.map((u) => u.estHoursPerYear), 1);
  const selected = useCases.find((u) => u.id === selectedId) ?? null;
  const filtered = JSON.stringify(view) !== JSON.stringify({ ...IDEAS_DEFAULT, sort: view.sort, dir: view.dir });

  // Filters replace the address (no history spam); opening a row adds a history entry, so Back closes it.
  const go = useCallback(
    (next: Partial<IdeasView>, extra: Record<string, string | null> = {}, push = false) => {
      const p = viewToParams({ ...view, ...next }, IDEAS_DEFAULT, IDEAS_PARAM_NAMES);
      const keep = { id: selectedId, ...extra };
      for (const [k, v] of Object.entries(keep)) if (v) p.set(k, v);
      const url = p.toString() ? `${pathname}?${p}` : pathname;
      if (push) router.push(url, { scroll: false });
      else router.replace(url, { scroll: false });
    },
    [view, selectedId, pathname, router],
  );

  const sortBy = (key: IdeasView["sort"]) => go({ sort: key, dir: view.sort === key && view.dir === "desc" ? "asc" : "desc" });
  const clear = () => go({ ...IDEAS_DEFAULT, sort: view.sort, dir: view.dir });
  const toggleDept = (d: string) => go({ depts: view.depts.includes(d) ? view.depts.filter((x) => x !== d) : [...view.depts, d] });

  const shareParams = viewToParams(view, IDEAS_DEFAULT, IDEAS_PARAM_NAMES).toString();
  const summary = t.ideas.page.summary(result.rows.length, fmt.number(result.hours));
  const col = t.ideas.page.columns;

  return (
    <main className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex max-w-2xl flex-col gap-1">
          <h1 className="text-page-title font-semibold leading-tight">{t.nav.ideas}</h1>
          <p className="text-body text-ink-muted">{t.ideas.page.intro}</p>
        </div>
        <ShareMenu
          content={{
            livePath: `/share/ideas${shareParams ? `?${shareParams}` : ""}`,
            title: t.ideas.page.shareTitle,
            subtitle: describeIdeasView(view, locale),
            summary,
            header: [col.useCase, col.department, col.status, col.hours, col.mentionedBy, col.owner],
            rows: result.rows.map((u) => [
              u.title,
              u.team,
              t.status[u.status],
              u.estHoursPerYear,
              t.ideas.table.ofTotal(u.mentions, u.interviewsInTeam),
              u.ownerName ?? t.ideas.table.noOwner,
            ]),
            fileName: "bacon-use-cases",
          }}
        />
      </div>

      {progress && <MappingStatus progress={progress} ideas={useCases.length} />}

      <TopThree useCases={useCases} owners={editable ? owners : []} onOpen={(id) => go({}, { id }, true)} />

      <div className="flex flex-col gap-3">
        <CountTabs
          label={t.ideas.table.status}
          value={view.status}
          onChange={(status) => go({ status })}
          options={[
            { value: "all" as const, label: t.ideas.table.all, count: result.total },
            ...IDEA_STATUSES.map((s) => ({ value: s, label: t.status[s], count: result.counts[s] })),
          ]}
        />
        <div className="flex flex-wrap items-center gap-1">
          <SearchBox value={view.q} onChange={(q) => go({ q })} placeholder={t.ideas.page.search} />
          <FilterMenu label={t.ideas.table.department} summary={view.depts.length ? (view.depts.length === 1 ? view.depts[0] : t.ideas.table.selected(view.depts.length)) : null}>
            <AllOption label={t.ideas.table.allDepartments} checked={view.depts.length === 0} onSelect={() => go({ depts: [] })} />
            {departments.map((d) => (
              <MenuOption key={d} checked={view.depts.includes(d)} onChange={() => toggleDept(d)}>
                {d}
              </MenuOption>
            ))}
          </FilterMenu>
          <FilterMenu label={t.ideas.table.owner} summary={view.owner === "yes" ? t.ideas.page.ownerHasOne : view.owner === "no" ? t.ideas.page.ownerMissing : null}>
            {(
              [
                ["any", t.ideas.page.ownerAny],
                ["yes", t.ideas.page.ownerYes],
                ["no", t.ideas.page.ownerNo],
              ] as const
            ).map(([value, label]) => (
              <MenuOption key={value} type="radio" checked={view.owner === value} onChange={() => go({ owner: value })}>
                {label}
              </MenuOption>
            ))}
          </FilterMenu>
        </div>
        <ResultLine onClear={filtered ? clear : null}>
          {t.ideas.page.showing} <b className="text-ink">{result.rows.length}</b> {t.ideas.page.of(result.total)} ·{" "}
          {result.rows.every((u) => u.status === "stopped") ? (
            t.ideas.page.stoppedDontCount
          ) : (
            <>
              ≈ <b className="text-ink">{t.ideas.page.hoursUnit(fmt.number(result.hours))}</b> {t.ideas.page.aYear}
              {result.rows.some((u) => u.status === "stopped") ? t.ideas.page.notCountingStopped : ""}
            </>
          )}
        </ResultLine>
      </div>

      {result.rows.length === 0 ? (
        <EmptyResult what={t.ideas.page.what} onClear={clear} />
      ) : (
        <IdeasTable rows={result.rows} maxHours={maxHours} view={view} onSort={sortBy} onOpen={(id) => go({}, { id }, true)} selectedId={selectedId} />
      )}

      <Suggestions existing={alreadyHave(fromInterviews)} />

      {selected && (
        <DetailPanel title={selected.title} onClose={() => go({}, { id: null })}>
          <IdeaDetail useCase={selected} />
          {editable && <IdeaEditor key={selected.id} idea={selected} others={useCases} teams={progress?.teams.map((t) => t.name) ?? departments} onDone={() => go({}, { id: null })} />}
        </DetailPanel>
      )}
    </main>
  );
}

function IdeaDetail({ useCase: u }: { useCase: UseCase }) {
  const t = useT();
  const fmt = useFormat();
  const locale = useLocale();
  const isAdmin = useIsAdmin();
  const edits = useBriefEdits();
  const draft = briefs[u.id];
  const merged = draft ? mergeBrief(draft, edits[u.id]) : null;
  const e = merged ? economics(merged.brief) : null;
  return (
    <>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <StatusPill status={u.status} />
          <Badge>{u.team}</Badge>
        </div>
        <h2 className="text-card-title">{u.title}</h2>
        <p className="text-body leading-normal text-ink-muted">{merged?.brief.fix.summary ?? u.description}</p>
      </div>
      <dl className="grid grid-cols-2 gap-4 border-t border-line-strong pt-5">
        <div>
          <dt className="text-meta text-ink-muted">{t.ideas.detail.timeItCouldSave}</dt>
          <dd className="m-0 text-kpi">{t.ideas.table.hours(fmt.number(u.estHoursPerYear))}</dd>
          <dd className="m-0 text-meta text-ink-muted">{t.ideas.detail.aYearEstimated}</dd>
        </div>
        <div>
          <dt className="text-meta text-ink-muted">{t.ideas.detail.evidence}</dt>
          <dd className="m-0 text-kpi">{t.ideas.table.ofTotal(u.mentions, u.interviewsInTeam)}</dd>
          <dd className="m-0 text-meta text-ink-muted">{t.ideas.detail.inTeamMentioned(u.team)}</dd>
        </div>
      </dl>
      {isAdmin && u.volunteers && u.volunteers.length > 0 && (
        <section aria-labelledby={`volunteers-${u.id}`} className="flex flex-col gap-2 rounded-lg border border-line bg-surface-050 p-4">
          <h3 id={`volunteers-${u.id}`} className="text-body font-semibold">
            {t.ideas.detail.volunteers}
          </h3>
          <ul className="flex flex-wrap gap-2">
            {u.volunteers.map((v) => (
              <li key={`${v.name}-${v.team}`} className="rounded-md bg-surface-100 px-2.5 py-1 text-small font-medium">
                {v.name}
                {v.team && <span className="text-ink-muted"> · {v.team}</span>}
              </li>
            ))}
          </ul>
          <p className="text-caption leading-snug">{t.ideas.detail.volunteersNote}</p>
        </section>
      )}
      {merged && e && (
        <dl className="grid gap-3 rounded-lg border border-line bg-surface-100 p-4 text-body">
          <div>
            <dt className="text-caption text-ink-muted">{t.ideas.brief.sections.pain}</dt>
            <dd className="m-0 leading-snug">{merged.brief.pain.task}</dd>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <dt className="text-caption text-ink-muted">{t.ideas.brief.sections.build}</dt>
              <dd className="m-0 leading-snug">
                {builderLabel(merged.brief.build.builder, locale)} · {modelById(merged.brief.build.model).name}
              </dd>
            </div>
            <div>
              <dt className="text-caption text-ink-muted">{t.ideas.detail.runningCost}</dt>
              <dd className="m-0 leading-snug">{t.ideas.detail.aMonth(fmt.dkk(roundEstimate(e.totalDkkPerMonth)))}</dd>
            </div>
          </div>
          <div>
            <dt className="text-caption text-ink-muted">{t.ideas.table.owner}</dt>
            <dd className="m-0">{u.ownerName ?? t.ideas.table.noOwnerYet}</dd>
          </div>
        </dl>
      )}
      <div className="flex flex-col gap-1 rounded-lg border border-line bg-surface-050 p-4">
        <span className="text-meta font-medium">{t.ideas.table.nextStep}</span>
        <span className="text-body">{u.origin === "library" ? t.ideas.nextStep.library : t.ideas.nextStep[u.status]}</span>
      </div>
      <div className="flex flex-col gap-2">
        {/* Ideas added from the library in the demo live in this browser; saved ones have a page. */}
        {u.origin === "library" && u.id.startsWith("lib-") ? (
          isAdmin && <button
            type="button"
            onClick={() => updatePlan((p) => ({ ...p, addedIdeas: (p.addedIdeas ?? []).filter((id) => `lib-${id}` !== u.id) }))}
            className="flex min-h-control cursor-pointer items-center justify-center rounded-md border border-line bg-surface-100 px-4 text-small font-semibold"
          >
            {t.ideas.detail.removeFromIdeas}
          </button>
        ) : (
          <ButtonLink href={`/ideas/${u.id}`} className="h-12 text-body">
            {t.ideas.detail.openFull}
          </ButtonLink>
        )}
        {merged && (
          <span className="text-center text-meta text-ink-muted">
            {t.ideas.detail.sectionsConfirmed(merged.confirmed.length, SECTION_IDS.length)}
          </span>
        )}
      </div>
    </>
  );
}
