import type { UiLocale } from "./i18n/locales";
import { messagesFor } from "./i18n/messages";
import type { RiskClass, Tool, ToolSource, UseCase, UseCaseStatus } from "./types";

// A "view" is a list with filters and a sort order, described entirely by URL parameters.
// The same parameters drive the page in the app, the live share link, the copy for email
// and the CSV, so whatever the AI lead sees is exactly what they send.

export type SortDir = "asc" | "desc";
export type OwnerFilter = "any" | "yes" | "no";

const list = (v: string | null) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : []);
const one = <T extends string>(v: string | null, allowed: readonly T[], fallback: T): T =>
  allowed.includes(v as T) ? (v as T) : fallback;

/* Ideas ---------------------------------------------------------------------- */

export const IDEA_STATUSES: UseCaseStatus[] = ["new", "pilot", "rolled_out", "stopped"];
export const IDEA_SORTS = ["hours", "evidence", "title", "status"] as const;

export type IdeasView = {
  status: UseCaseStatus | "all";
  depts: string[];
  owner: OwnerFilter;
  q: string;
  sort: (typeof IDEA_SORTS)[number];
  dir: SortDir;
};

export const IDEAS_DEFAULT: IdeasView = { status: "all", depts: [], owner: "any", q: "", sort: "hours", dir: "desc" };

export function parseIdeasView(p: URLSearchParams): IdeasView {
  return {
    status: one(p.get("status"), [...IDEA_STATUSES, "all"] as const, "all"),
    depts: list(p.get("dept")),
    owner: one(p.get("owner"), ["any", "yes", "no"] as const, "any"),
    q: (p.get("q") ?? "").slice(0, 100),
    sort: one(p.get("sort"), IDEA_SORTS, "hours"),
    dir: one(p.get("dir"), ["asc", "desc"] as const, "desc"),
  };
}

const evidenceShare = (u: UseCase) => (u.interviewsInTeam ? u.mentions / u.interviewsInTeam : 0);

/** Everything except the status, so the status tabs can show how many each would give. */
function matchesIdeaFilters(u: UseCase, v: IdeasView) {
  const q = v.q.toLowerCase();
  return (
    (v.depts.length === 0 || v.depts.includes(u.team)) &&
    (v.owner === "any" || (v.owner === "yes" ? !!u.ownerName : !u.ownerName)) &&
    (!q || `${u.title} ${u.description} ${u.team}`.toLowerCase().includes(q))
  );
}

export function applyIdeasView(rows: UseCase[], v: IdeasView) {
  const base = rows.filter((u) => u.status !== "rejected" && matchesIdeaFilters(u, v));
  const counts = Object.fromEntries(IDEA_STATUSES.map((s) => [s, base.filter((u) => u.status === s).length])) as Record<
    UseCaseStatus,
    number
  >;
  const filtered = v.status === "all" ? base : base.filter((u) => u.status === v.status);
  const sign = v.dir === "asc" ? 1 : -1;
  const by: Record<IdeasView["sort"], (a: UseCase, b: UseCase) => number> = {
    hours: (a, b) => a.estHoursPerYear - b.estHoursPerYear,
    evidence: (a, b) => evidenceShare(a) - evidenceShare(b),
    title: (a, b) => a.title.localeCompare(b.title),
    status: (a, b) => IDEA_STATUSES.indexOf(a.status) - IDEA_STATUSES.indexOf(b.status),
  };
  const sorted = [...filtered].sort((a, b) => sign * by[v.sort](a, b) || b.estHoursPerYear - a.estHoursPerYear);
  return {
    rows: sorted,
    counts,
    total: base.length,
    hours: sorted.filter((u) => u.status !== "stopped").reduce((n, u) => n + u.estHoursPerYear, 0),
  };
}

export function describeIdeasView(v: IdeasView, locale: UiLocale = "en"): string {
  const t = messagesFor(locale);
  const parts = [
    v.status === "all" ? t.ideas.view.allStatuses : t.status[v.status],
    v.depts.length ? v.depts.join(", ") : "",
    v.owner === "yes" ? t.ideas.view.withOwner : v.owner === "no" ? t.ideas.view.withoutOwner : "",
    v.q ? t.ideas.view.matching(v.q) : "",
  ];
  return parts.filter(Boolean).join(" · ");
}

/* Register ------------------------------------------------------------------- */

export const RISK_ORDER: RiskClass[] = ["prohibited", "high_risk", "art50", "minimal"];
export const TOOL_SORTS = ["attention", "cost", "users", "name", "risk"] as const;

export type RegisterView = {
  risks: RiskClass[];
  owner: OwnerFilter;
  source: ToolSource | "any";
  depts: string[];
  personal: boolean;
  q: string;
  sort: (typeof TOOL_SORTS)[number];
  dir: SortDir;
};

export const REGISTER_DEFAULT: RegisterView = {
  risks: [],
  owner: "any",
  source: "any",
  depts: [],
  personal: false,
  q: "",
  sort: "attention",
  dir: "desc",
};

export function parseRegisterView(p: URLSearchParams): RegisterView {
  return {
    risks: list(p.get("risk")).filter((r): r is RiskClass => (RISK_ORDER as string[]).includes(r)),
    owner: one(p.get("owner"), ["any", "yes", "no"] as const, "any"),
    source: one(p.get("source"), ["any", "accounting", "login", "manual"] as const, "any"),
    depts: list(p.get("dept")),
    personal: p.get("personal") === "1",
    q: (p.get("q") ?? "").slice(0, 100),
    sort: one(p.get("sort"), TOOL_SORTS, "attention"),
    dir: one(p.get("dir"), ["asc", "desc"] as const, "desc"),
  };
}

/** How much a tool needs the AI lead: high risk first, then no owner, then personal data. */
const attention = (t: Tool) =>
  (t.riskClass === "prohibited" ? 8 : t.riskClass === "high_risk" ? 4 : 0) + (t.ownerName ? 0 : 2) + (t.personalData ? 1 : 0);

export function applyRegisterView(rows: Tool[], v: RegisterView) {
  const q = v.q.toLowerCase();
  const filtered = rows.filter(
    (t) =>
      (v.risks.length === 0 || v.risks.includes(t.riskClass)) &&
      (v.owner === "any" || (v.owner === "yes" ? !!t.ownerName : !t.ownerName)) &&
      (v.source === "any" || t.sources.includes(v.source)) &&
      (v.depts.length === 0 || v.depts.includes(t.team)) &&
      (!v.personal || t.personalData) &&
      (!q || `${t.name} ${t.vendor} ${t.team}`.toLowerCase().includes(q)),
  );
  const sign = v.dir === "asc" ? 1 : -1;
  const by: Record<RegisterView["sort"], (a: Tool, b: Tool) => number> = {
    attention: (a, b) => attention(a) - attention(b),
    cost: (a, b) => a.monthlyCost - b.monthlyCost,
    users: (a, b) => a.userCount - b.userCount,
    name: (a, b) => a.name.localeCompare(b.name),
    risk: (a, b) => RISK_ORDER.indexOf(b.riskClass) - RISK_ORDER.indexOf(a.riskClass),
  };
  const sorted = [...filtered].sort((a, b) => sign * by[v.sort](a, b) || b.monthlyCost - a.monthlyCost);
  return {
    rows: sorted,
    total: rows.length,
    withoutOwner: sorted.filter((t) => !t.ownerName).length,
    monthlyCost: sorted.reduce((n, t) => n + t.monthlyCost, 0),
  };
}

export function describeRegisterView(v: RegisterView, locale: UiLocale = "en"): string {
  const t = messagesFor(locale);
  const parts = [
    v.risks.length ? v.risks.map((r) => t.risk[r]).join(", ") : t.register.allRiskClasses,
    v.owner === "yes" ? t.ideas.view.withOwner : v.owner === "no" ? t.ideas.view.withoutOwner : "",
    v.source !== "any" ? t.register.view.foundIn(t.source[v.source].toLowerCase()) : "",
    v.depts.length ? v.depts.join(", ") : "",
    v.personal ? t.register.view.personal : "",
    v.q ? t.ideas.view.matching(v.q) : "",
  ];
  return parts.filter(Boolean).join(" · ");
}

/* URL --------------------------------------------------------------------- */

/** Only non-default values go into the URL, so links stay short and readable. */
export function viewToParams<V extends Record<string, unknown>>(view: V, defaults: V, names: Partial<Record<keyof V, string>> = {}) {
  const p = new URLSearchParams();
  for (const key of Object.keys(view) as (keyof V)[]) {
    const value = view[key];
    const name = names[key] ?? String(key);
    if (JSON.stringify(value) === JSON.stringify(defaults[key])) continue;
    if (Array.isArray(value)) p.set(name, value.join(","));
    else if (typeof value === "boolean") p.set(name, value ? "1" : "0");
    else p.set(name, String(value));
  }
  return p;
}

export const IDEAS_PARAM_NAMES = { depts: "dept" } as const;
export const REGISTER_PARAM_NAMES = { depts: "dept", risks: "risk" } as const;

/* Export ------------------------------------------------------------------ */

/** RFC 4180 CSV with a BOM, so Excel opens Danish characters correctly. */
export function toCsv(header: string[], rows: (string | number)[][]): string {
  const cell = (v: string | number) => {
    const s = String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}

export const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type EmailOpts = { title: string; subtitle: string; summary: string; link: string; header: string[]; rows: (string | number)[][]; locale?: UiLocale };

/** A table that keeps its formatting when pasted into Outlook, Gmail or Teams. Inline styles only. */
export function toEmailHtml(opts: EmailOpts) {
  const t = messagesFor(opts.locale ?? "en").ideas.table.email;
  const th = opts.header
    .map((h) => `<th style="text-align:left;padding:8px 12px;border-bottom:2px solid #111;font:600 13px Arial,sans-serif;color:#111">${escapeHtml(h)}</th>`)
    .join("");
  const trs = opts.rows
    .map(
      (r) =>
        `<tr>${r
          .map((c) => `<td style="padding:8px 12px;border-bottom:1px solid #E0E0DC;font:14px Arial,sans-serif;color:#111;vertical-align:top">${escapeHtml(String(c))}</td>`)
          .join("")}</tr>`,
    )
    .join("");
  return `<div style="font-family:Arial,sans-serif;color:#111">
<p style="margin:0 0 4px;font:700 18px Arial,sans-serif">${escapeHtml(opts.title)}</p>
<p style="margin:0 0 4px;font:14px Arial,sans-serif;color:#4A4A46">${escapeHtml(opts.subtitle)}</p>
<p style="margin:0 0 12px;font:600 14px Arial,sans-serif">${escapeHtml(opts.summary)}</p>
<table style="border-collapse:collapse;width:100%"><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table>
<p style="margin:12px 0 0;font:13px Arial,sans-serif"><a href="${escapeHtml(opts.link)}" style="color:#111">${escapeHtml(t.openLive)}</a> · ${escapeHtml(t.teamOnly)}</p>
</div>`;
}

export function toEmailText(opts: EmailOpts) {
  const t = messagesFor(opts.locale ?? "en").ideas.table.email;
  return [opts.title, opts.subtitle, opts.summary, "", ...opts.rows.map((r) => `• ${r.join(" · ")}`), "", `${t.liveView}: ${opts.link}`].join("\n");
}
