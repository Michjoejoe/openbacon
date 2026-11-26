"use client";

import { useRef, useState, type ReactNode } from "react";
import { useFormat, useT } from "@/lib/i18n/client";
import type { RiskClass, Tool } from "@/lib/types";
import type { RegisterView } from "@/lib/views";
import { Badge, type BadgeTone } from "../ui";
import { DbHeader, OwnerName } from "./db";
import { useDismiss } from "../use-dismiss";

// The AI register as a database view. Without onSort/onOpen it renders read-only, as on a share link.

// Risk is status: neutral when minimal, a warning when people must be told, an error when high.
export const RISK_TONE: Record<RiskClass, BadgeTone> = {
  minimal: "neutral",
  art50: "warn",
  high_risk: "danger",
  prohibited: "danger",
};

type Props = {
  rows: Tool[];
  view?: Pick<RegisterView, "sort" | "dir">;
  onSort?: (key: RegisterView["sort"]) => void;
  onOpen?: (id: string) => void;
  selectedId?: string | null;
  // Inline owner assignment. Leave out for read-only views.
  members?: string[];
  onAssignOwner?: (toolId: string, owner: string | null) => void;
};

// Markings are calm badges with a coloured dot (amber: watch out, red: serious), so a column
// of them doesn't shout louder than the risk class next to it.
function Flag({ dot, children }: { dot: "warn" | "danger"; children: ReactNode }) {
  return (
    <Badge size="sm" className="gap-1.5">
      <span className={`h-1.5 w-1.5 flex-none rounded-pill ${dot === "danger" ? "bg-signal-danger" : "bg-accent-cat"}`} aria-hidden="true" />
      {children}
    </Badge>
  );
}

function Flags({ tool }: { tool: Tool }) {
  const t = useT().register.flags;
  return (
    <span className="flex flex-wrap gap-1">
      {tool.hrFlag && <Flag dot="danger">{t.hr}</Flag>}
      {tool.personalData && <Flag dot="warn">{t.personalData}</Flag>}
      {tool.paymentCount > 1 && <Flag dot="warn">{t.paidOn(tool.paymentCount)}</Flag>}
    </span>
  );
}

function Initial({ name }: { name: string }) {
  return (
    <span className="flex h-6 w-6 flex-none items-center justify-center rounded-md bg-fill-active text-caption font-semibold text-ink-soft shadow-ring-1" aria-hidden="true">
      {name.charAt(0)}
    </span>
  );
}

/** Click the owner cell to assign someone, like a person property. */
function OwnerCell({ tool, members, onAssign }: { tool: Tool; members: string[]; onAssign: (owner: string | null) => void }) {
  const t = useT().register.owner;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useDismiss(ref, open, () => setOpen(false));

  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={tool.ownerName ? t.current(tool.ownerName, tool.name) : t.assignTo(tool.name)}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-[36px] w-full cursor-pointer items-center rounded-sm px-1.5 text-left hover:bg-surface-200"
      >
        {tool.ownerName ? (
          <OwnerName name={tool.ownerName} />
        ) : (
          <span className="flex items-center gap-1.5 text-ink-muted">
            <span className="h-2 w-2 rounded-pill bg-signal-danger" aria-hidden="true" />
            {t.assign}
          </span>
        )}
      </button>
      {open && (
        <div role="menu" className="absolute left-0 top-full z-30 mt-1 w-[200px] rounded-lg border border-line bg-surface-100 p-1.5 shadow-float">
          <span className="block px-2.5 pb-1 pt-1.5 text-caption text-ink-muted">{t.of(tool.name)}</span>
          {members.map((m) => (
            <button
              key={m}
              type="button"
              role="menuitemradio"
              aria-checked={tool.ownerName === m}
              onClick={() => {
                onAssign(m);
                setOpen(false);
              }}
              className="flex min-h-[40px] w-full cursor-pointer items-center justify-between rounded-md px-2.5 text-left text-small hover:bg-surface-200"
            >
              <OwnerName name={m} />
              {tool.ownerName === m && <span aria-hidden="true">✓</span>}
            </button>
          ))}
          {tool.ownerName && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onAssign(null);
                setOpen(false);
              }}
              className="mt-1 flex min-h-[40px] w-full cursor-pointer items-center rounded-md border-t border-line px-2.5 text-left text-small text-ink-muted hover:bg-surface-200"
            >
              {t.remove}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function RegisterTable({ rows, view, onSort, onOpen, selectedId, members, onAssignOwner }: Props) {
  const m = useT();
  const fmt = useFormat();
  const col = m.register.columns;
  const sortProps = view && onSort ? { sort: view.sort, dir: view.dir, onSort } : {};
  const cell = "px-2 py-1.5 align-middle";
  const total = rows.reduce((n, t) => n + t.monthlyCost, 0);

  return (
    <>
      <div className="glass hidden overflow-x-auto rounded-2xl bg-surface-100 px-2 pt-1 shadow-ring-1 lg:block">
        <table className="w-full min-w-[860px] border-collapse text-small">
          <thead className="border-b border-line-strong">
            <tr>
              <DbHeader<RegisterView["sort"]> label={col.tool} kind="text" sortKey="name" {...sortProps} />
              <DbHeader label={m.ideas.table.department} kind="list" />
              <DbHeader label={m.ideas.table.owner} kind="person" />
              <DbHeader<RegisterView["sort"]> label={col.risk} kind="select" sortKey="risk" {...sortProps} />
              <DbHeader label={col.foundIn} kind="list" />
              <DbHeader<RegisterView["sort"]> label={col.users} kind="number" sortKey="users" align="right" {...sortProps} />
              <DbHeader<RegisterView["sort"]> label={col.aMonth} kind="money" sortKey="cost" align="right" {...sortProps} />
              <DbHeader label={col.flags} kind="flag" last />
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr
                key={t.id}
                onClick={onOpen ? () => onOpen(t.id) : undefined}
                className={`group h-11 border-b border-line lg:h-9 ${onOpen ? "cursor-pointer hover:bg-fill-hover" : ""} ${selectedId === t.id ? "bg-fill-active" : ""}`}
              >
                <td className={`${cell} min-w-[220px]`}>
                  <span className="flex items-center gap-2">
                    <Initial name={t.vendor} />
                    <span className="truncate font-semibold text-ink-strong">{t.name}</span>
                    {onOpen && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpen(t.id);
                        }}
                        aria-label={m.ideas.table.openItem(t.name)}
                        className="ml-auto flex h-7 flex-none cursor-pointer items-center gap-1 rounded-pill border border-line-control bg-surface-200 px-2.5 text-caption font-semibold text-ink-muted opacity-0 hover:text-ink focus:opacity-100 group-hover:opacity-100"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M14 4h6v6M10 14L20 4M20 14v6H4V4h6" />
                        </svg>
                        {m.ideas.table.open}
                      </button>
                    )}
                  </span>
                </td>
                <td className={`${cell} text-ink-muted`}>{t.team}</td>
                <td className={`${cell} min-w-[150px]`}>
                  {members && onAssignOwner ? (
                    <OwnerCell tool={t} members={members} onAssign={(owner) => onAssignOwner(t.id, owner)} />
                  ) : t.ownerName ? (
                    <span className="px-1.5">
                      <OwnerName name={t.ownerName} />
                    </span>
                  ) : (
                    <Badge size="sm" tone="danger">{m.ideas.table.noOwner}</Badge>
                  )}
                </td>
                <td className={cell}>
                  <span title={t.riskReason}>
                    <Badge size="sm" tone={RISK_TONE[t.riskClass]}>{m.risk[t.riskClass]}</Badge>
                  </span>
                </td>
                <td className={`${cell} text-ink-muted`}>{t.sources.map((s) => m.source[s]).join(", ")}</td>
                <td className={`${cell} text-right tabular-nums`}>{fmt.number(t.userCount)}</td>
                <td className={`${cell} text-right tabular-nums`}>{t.monthlyCost ? fmt.dkk(t.monthlyCost) : <span className="text-ink-muted">{m.register.free}</span>}</td>
                <td className="px-2 py-1.5 align-middle">
                  <Flags tool={t} />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="h-10 text-caption text-ink-muted">
              <td className="px-3">
                <span className="uppercase tracking-[0.06em]">{m.ideas.table.count}</span> <b className="text-ink">{rows.length}</b>
              </td>
              <td colSpan={5} />
              <td className="px-3 text-right">
                <span className="uppercase tracking-[0.06em]">{m.ideas.table.sum}</span> <b className="text-ink tabular-nums">{fmt.dkk(total)}</b>
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Phones: one compact card per row */}
      <ul className="grid gap-2 md:grid-cols-2 lg:hidden">
        {rows.map((t) => {
          const body = (
            <>
              <div className="flex items-start justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2">
                  <Initial name={t.vendor} />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-card-title">{t.name}</span>
                    <span className="text-meta text-ink-muted">{t.team}</span>
                  </span>
                </span>
                <Badge size="sm" tone={RISK_TONE[t.riskClass]}>{m.risk[t.riskClass]}</Badge>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-meta text-ink-muted">
                <span className="font-semibold text-ink">{t.ownerName ?? m.ideas.table.noOwner}</span>
                <span>{m.register.users(t.userCount, fmt.number(t.userCount))}</span>
                <span>{t.monthlyCost ? m.register.perMonth(fmt.dkk(t.monthlyCost)) : m.register.free}</span>
              </div>
              <Flags tool={t} />
            </>
          );
          return (
            <li key={t.id}>
              {onOpen ? (
                <button type="button" onClick={() => onOpen(t.id)} className="flex h-full w-full cursor-pointer flex-col gap-2 rounded-lg border border-line bg-surface-100 p-4 text-left">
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
