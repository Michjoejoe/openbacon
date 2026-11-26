"use client";

import type { ReactNode } from "react";
import { useFormat, useLocale, useT } from "@/lib/i18n/client";
import { modelById } from "@/lib/models";
import type { UseCase } from "@/lib/types";
import { builderLabel, dataLocationLabel, economics, roundEstimate, type Brief, type SectionId } from "@/lib/use-case-brief";
import { RISK_TONE } from "../table/register-table";
import { Badge } from "../ui";

// Read-only rendering of a use case brief. Used on the use case page and on share links.
// A client component, so it reads the language from the provider in the root layout.

/** A date in the reader's language, or "Not set". */
export function useDateOrNotSet() {
  const t = useT();
  const fmt = useFormat();
  return (iso: string | null | undefined) => (iso ? fmt.date(iso) : t.common.notSet);
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-caption text-ink-muted">{label}</span>
      <span className="text-body leading-snug">{children}</span>
    </div>
  );
}

/** The four numbers that matter, from the brief's own inputs. */
export function EconomicsStrip({ brief }: { brief: Brief }) {
  const m = useT();
  const t = m.ideas.brief;
  const fmt = useFormat();
  const e = economics(brief);
  const items = [
    { value: m.ideas.table.hours(fmt.number(roundEstimate(e.hoursSavedPerYear))), label: t.savedAYear },
    { value: fmt.dkk(roundEstimate(e.valueDkkPerYear)), label: t.worthAYear },
    { value: fmt.dkk(roundEstimate(e.totalDkkPerMonth)), label: t.runningCostMonth },
    {
      value: e.paybackMonths === null ? t.paybackNever : e.paybackMonths < 1 ? t.paybackUnderOne : t.paybackMonths(Math.ceil(e.paybackMonths)),
      label: t.toPayBack,
    },
  ];
  return (
    <section aria-label={t.keyFigures} className="grid grid-cols-2 gap-6 border-t border-line-strong pt-5 md:grid-cols-4">
      {items.map((i) => (
        <div key={i.label} className="flex flex-col gap-1">
          <span className="text-kpi">{i.value}</span>
          <span className="text-small text-ink-muted">{i.label}</span>
        </div>
      ))}
    </section>
  );
}

export function SectionBody({ id, brief, useCase }: { id: SectionId; brief: Brief; useCase: UseCase }) {
  const m = useT();
  const t = m.ideas.brief;
  const f = t.fields;
  const fmt = useFormat();
  const locale = useLocale();
  const formatDate = useDateOrNotSet();
  switch (id) {
    case "pain": {
      const p = brief.pain;
      return (
        <div className="flex flex-col gap-4">
          {p.quote && <blockquote className="m-0 border-l-[3px] border-line-control pl-4 text-card-title italic leading-snug">“{p.quote}”</blockquote>}
          <p className="text-body leading-relaxed">{p.task}</p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Fact label={t.who}>{p.who}</Fact>
            <Fact label={f.hoursPerWeek.label}>{t.hoursAWeek(fmt.number(p.hoursPerWeek))}</Fact>
            <Fact label={m.ideas.detail.evidence}>{m.ideas.rows.mentioned(useCase.mentions, useCase.interviewsInTeam)}</Fact>
          </div>
          <Fact label={f.whyManual.label}>{p.whyManual}</Fact>
        </div>
      );
    }
    case "fix": {
      const fix = brief.fix;
      const steps = fix.steps.split("\n").map((s) => s.trim()).filter(Boolean);
      return (
        <div className="flex flex-col gap-4">
          <p className="text-card-title font-semibold leading-snug tracking-[-0.01em]">{fix.summary}</p>
          {steps.length > 0 && (
            <ol className="m-0 flex list-none flex-col gap-2 p-0">
              {steps.map((s, i) => (
                <li key={i} className="flex items-start gap-3 text-body">
                  <span className="flex h-6 w-6 flex-none items-center justify-center rounded-pill bg-primary text-caption font-semibold text-primary-ink">{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Fact label={f.humanCheck.label}>{fix.humanCheck}</Fact>
            <Fact label={t.mustNotTouch}>{fix.mustNotTouch}</Fact>
          </div>
        </div>
      );
    }
    case "build": {
      const b = brief.build;
      const model = modelById(b.model);
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          <Fact label={f.builder.label}>{builderLabel(b.builder, locale)}</Fact>
          <Fact label={f.systems.label}>{b.systems}</Fact>
          <Fact label={f.model.label}>
            <b>{model.name}</b>
            <span className="block text-meta text-ink-muted">{model.goodFor}</span>
          </Fact>
          <Fact label={f.dataLocation.label}>{dataLocationLabel(b.dataLocation, locale)}</Fact>
          <Fact label={f.buildDays.label}>{t.days(b.buildDays, fmt.number(b.buildDays))}</Fact>
        </div>
      );
    }
    case "cost": {
      const c = brief.cost;
      const e = economics(brief);
      return (
        <div className="flex flex-col gap-4">
          <table className="w-full border-collapse text-body">
            <tbody>
              <Row label={f.model.label} value={fmt.dkk(roundEstimate(e.modelDkkPerMonth))} note={t.aMonth} />
              <Row label={t.otherCosts} value={fmt.dkk(c.otherMonthlyDkk)} note={t.aMonth} />
              <Row label={t.runningCost} value={fmt.dkk(roundEstimate(e.totalDkkPerMonth))} note={t.aMonth} strong />
              <Row label={t.timeSaved} value={m.ideas.table.hours(fmt.number(roundEstimate(e.hoursSavedPerYear)))} note={t.aYearShare(c.hoursSavedShare)} />
              <Row label={t.worth} value={fmt.dkk(roundEstimate(e.valueDkkPerYear))} note={t.aYearAt(fmt.dkk(c.hourlyCostDkk))} strong />
            </tbody>
          </table>
          {brief.build.model === "licence" ? (
            <p className="text-meta text-ink-muted">{t.licence}</p>
          ) : null}
        </div>
      );
    }
    case "risk": {
      const r = brief.risk;
      return (
        <div className="grid gap-4 sm:grid-cols-3">
          <Fact label={f.riskClass.label}>
            <Badge tone={RISK_TONE[r.riskClass]}>{m.risk[r.riskClass]}</Badge>
          </Fact>
          <Fact label={f.personalData.label}>{r.personalData === "yes" ? t.yes : t.no}</Fact>
          <Fact label={f.disclosure.label}>{r.disclosure}</Fact>
        </div>
      );
    }
    case "pilot": {
      const p = brief.pilot;
      const today = new Date().toISOString().slice(0, 10);
      const due = p.evaluate && !p.result && p.evaluate <= today;
      return (
        <div className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Fact label={f.start.label}>{formatDate(p.start)}</Fact>
            <Fact label={f.evaluate.label}>
              {formatDate(p.evaluate)}
              {due && <span className="ml-2 rounded-xs bg-signal-warn-bg px-2 py-0.5 text-caption font-medium text-signal-warn">{t.due}</span>}
            </Fact>
            <Fact label={f.successMetric.label}>{p.successMetric}</Fact>
          </div>
          <div className={`rounded-2xl bg-surface-200 p-4 shadow-ring-1`}>
            <span className="text-caption font-medium">{f.result.label}</span>
            <p className="text-body leading-snug">{p.result || (useCase.status === "new" ? t.noPilotYet : t.notMeasuredYet)}</p>
          </div>
        </div>
      );
    }
  }
}

function Row({ label, value, note, strong = false }: { label: string; value: string; note: string; strong?: boolean }) {
  return (
    <tr className="border-b border-line last:border-b-0">
      <td className="py-2 pr-3 text-ink-muted">{label}</td>
      <td className={`py-2 pr-3 text-right ${strong ? "font-semibold" : ""}`}>{value}</td>
      <td className="w-[45%] py-2 text-meta text-ink-muted">{note}</td>
    </tr>
  );
}
