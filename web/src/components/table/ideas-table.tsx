"use client";

import { useFormat, useT } from "@/lib/i18n/client";
import type { UseCase, UseCaseStatus } from "@/lib/types";
import type { IdeasView } from "@/lib/views";
import { Bar } from "./controls";
import { Badge } from "../ui";
import { DbHeader, OwnerName } from "./db";

// The use-case table. Without onSort/onOpen it renders read-only, as on a share link.

const STATUS_DOT: Partial<Record<UseCaseStatus, string>> = {
  new: "var(--viz-info)",
  pilot: "var(--viz-spend)",
  rolled_out: "var(--viz-value)",
};

export function StatusPill({ status }: { status: UseCaseStatus }) {
  const t = useT();
  // Colour by meaning, as a dot: new is information, pilot is being worked on, rolled out is value.
  const dot = STATUS_DOT[status];
  return (
    <Badge size="sm" className="gap-1.5">
      {dot && <span className="h-1.5 w-1.5 flex-none rounded-pill" style={{ background: dot }} aria-hidden="true" />}
      {t.status[status]}
    </Badge>
  );
}

type Props = {
  rows: UseCase[];
  maxHours: number;
  view?: Pick<IdeasView, "sort" | "dir">;
  onSort?: (key: IdeasView["sort"]) => void;
  onOpen?: (id: string) => void;
  selectedId?: string | null;
};

export function IdeasTable({ rows, maxHours, view, onSort, onOpen, selectedId }: Props) {
  const t = useT();
  const fmt = useFormat();
  const col = t.ideas.page.columns;
  const sortProps = view && onSort ? { sort: view.sort, dir: view.dir, onSort } : {};
  const cell = "px-2 py-2 align-middle";
  // Same rule as the result line: stopped ideas don't save time.
  const hours = rows.filter((u) => u.status !== "stopped" && u.status !== "rejected").reduce((n, u) => n + (u.estHoursPerYear || 0), 0);

  return (
    <>
      {/* Desktop and tablet: a database view */}
      <div className="glass hidden overflow-x-auto rounded-2xl bg-surface-100 px-2 pt-1 shadow-ring-1 lg:block">
        <table className="w-full min-w-[860px] border-collapse text-meta tabular-nums">
          <thead className="border-b border-line-strong">
            <tr>
              <DbHeader<IdeasView["sort"]> label={col.useCase} kind="text" sortKey="title" {...sortProps} />
              <DbHeader label={col.department} kind="list" />
              <DbHeader<IdeasView["sort"]> label={col.status} kind="select" sortKey="status" {...sortProps} />
              <DbHeader<IdeasView["sort"]> label={col.hours} kind="number" sortKey="hours" align="right" {...sortProps} />
              <DbHeader<IdeasView["sort"]> label={col.evidence} kind="flag" sortKey="evidence" {...sortProps} />
              <DbHeader label={col.owner} kind="person" last />
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr
                key={u.id}
                onClick={onOpen ? () => onOpen(u.id) : undefined}
                className={`group h-11 border-b border-line lg:h-9 ${onOpen ? "cursor-pointer hover:bg-fill-hover" : ""} ${selectedId === u.id ? "bg-fill-active" : ""}`}
              >
                <td className={`${cell} max-w-[380px]`}>
                  <span className="flex items-center gap-2">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate font-semibold text-ink-strong">{u.title}</span>
                        {u.origin === "library" && <Badge size="sm">{u.mentions ? t.ideas.rows.confirmed : t.ideas.rows.toTest}</Badge>}
                      </span>
                      <span className="mt-0.5 line-clamp-1 text-caption text-ink-muted">{u.description}</span>
                    </span>
                    {onOpen && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpen(u.id);
                        }}
                        aria-label={t.ideas.table.openItem(u.title)}
                        className="flex h-7 flex-none cursor-pointer items-center gap-1 rounded-pill border border-line-control bg-surface-200 px-2.5 text-caption font-semibold text-ink-muted opacity-0 hover:text-ink focus:opacity-100 group-hover:opacity-100"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M14 4h6v6M10 14L20 4M20 14v6H4V4h6" />
                        </svg>
                        {t.ideas.table.open}
                      </button>
                    )}
                  </span>
                </td>
                <td className={`${cell} text-ink-muted`}>{u.team}</td>
                <td className={cell}>
                  <StatusPill status={u.status} />
                </td>
                <td className={`${cell} w-[140px] text-right`}>
                  {u.estHoursPerYear ? (
                    <>
                      <span className="font-semibold tabular-nums">{t.ideas.table.hours(fmt.number(u.estHoursPerYear))}</span>
                      <span className="mt-1 block">
                        <Bar value={u.estHoursPerYear} max={maxHours} color="bg-[var(--viz-value)]" />
                      </span>
                    </>
                  ) : (
                    <span className="text-meta text-ink-muted">{t.ideas.rows.notEstimated}</span>
                  )}
                </td>
                <td className={`${cell} w-[130px]`}>
                  {u.interviewsInTeam ? (
                    <>
                      <span className="text-meta font-medium tabular-nums">{t.ideas.table.ofTotal(u.mentions, u.interviewsInTeam)}</span>
                      <span className="mt-1 block">
                        <Bar value={u.mentions} max={u.interviewsInTeam} color="bg-[var(--viz-info)]" />
                      </span>
                    </>
                  ) : (
                    <span className="text-meta text-ink-muted">{t.ideas.rows.notAskedYet}</span>
                  )}
                </td>
                <td className="px-2 py-2 align-middle">{u.ownerName ? <OwnerName name={u.ownerName} /> : <Badge size="sm" tone="danger">{t.ideas.table.noOwner}</Badge>}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="h-10 text-caption text-ink-muted">
              <td className="px-3">
                <span className="uppercase tracking-[0.06em]">{t.ideas.table.count}</span> <b className="text-ink">{rows.length}</b>
              </td>
              <td colSpan={2} />
              <td className="px-3 text-right">
                <span className="uppercase tracking-[0.06em]">{t.ideas.table.sum}</span> <b className="text-ink tabular-nums">{t.ideas.table.hours(fmt.number(hours))}</b>
              </td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Phones: one compact card per row */}
      <ul className="grid gap-2 md:grid-cols-2 lg:hidden">
        {rows.map((u) => {
          const body = (
            <>
              <div className="flex items-start justify-between gap-3">
                <span className="text-card-title">{u.title}</span>
                <StatusPill status={u.status} />
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-meta text-ink-muted">
                {u.estHoursPerYear > 0 && <span className="font-semibold text-ink">{t.ideas.rows.hoursAYear(fmt.number(u.estHoursPerYear))}</span>}
                <span>{u.team}</span>
                <span>{u.interviewsInTeam ? t.ideas.rows.mentioned(u.mentions, u.interviewsInTeam) : t.ideas.rows.suggestedNotAsked}</span>
                {!u.ownerName && <span className="font-medium text-ink">{t.ideas.table.noOwner}</span>}
              </div>
            </>
          );
          return (
            <li key={u.id}>
              {onOpen ? (
                <button type="button" onClick={() => onOpen(u.id)} className="flex h-full w-full cursor-pointer flex-col gap-2 rounded-lg border border-line bg-surface-100 p-4 text-left">
                  {body}
                </button>
              ) : (
                <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface-100 p-4">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
