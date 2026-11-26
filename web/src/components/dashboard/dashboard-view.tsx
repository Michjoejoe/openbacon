"use client";

import Link from "next/link";
import type { Dashboard } from "@/lib/dashboard";
import { useFormat, useLocale, useT } from "@/lib/i18n/client";
import type { UiLocale } from "@/lib/i18n/locales";
import { roundEstimate } from "@/lib/use-case-brief";
import { KpiTile } from "../ui";
import { BarList, ChartCard, ColumnChart } from "./charts";

// "Nov" / "nov" on the axis; "November 2026" / "november 2026" in sentences and tables.
const monthLabel = (ym: string, month: (iso: string) => string) => month(`${ym}-15`).slice(0, 3);
const monthYear = (ym: string, month: (iso: string) => string) => `${month(`${ym}-15`)} ${ym.slice(0, 4)}`;

/**
 * Change against the previous period: a short pill (arrow and number, never colour alone)
 * with the comparison in plain words next to it. A jump from nothing isn't growth, so it says so.
 */
function Delta({
  change,
  format,
  upIsGood,
  period,
}: {
  change: { delta: number; previous: number };
  format: (n: number) => string;
  upIsGood: boolean;
  period: string;
}) {
  const t = useT().overview.dashboard;
  const rounded = Math.round(change.delta);
  const words = <span className="text-caption text-ink-subtle">{t.versus(period)}</span>;
  if (Math.round(change.previous) === 0 && rounded !== 0) {
    return null;
  }
  if (rounded === 0) {
    return (
      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <span className="whitespace-nowrap rounded-xs bg-fill-active px-2 py-0.5 text-caption font-medium text-ink-soft">{t.noChange}</span>
        {words}
      </span>
    );
  }
  const up = rounded > 0;
  const good = up === upIsGood;
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
      <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-xs px-2 py-0.5 text-caption font-medium tabular-nums ${good ? "bg-fill-active text-ink-soft" : "bg-signal-danger-bg text-signal-danger"}`}>
        <span aria-hidden="true">{up ? "▲" : "▼"}</span>
        <span className="sr-only">{up ? t.up : t.down}</span>
        {format(Math.abs(rounded))}
      </span>
      {words}
    </span>
  );
}

// Colour by meaning: new ideas are information (blue), pilots are being worked on (amber),
// rolled out is value (green), the total is plain ink and stopped is grey context.
const STAGE_FILL: Record<string, string> = {
  all: "var(--viz-accent)",
  new: "var(--viz-info)",
  pilot: "var(--viz-spend)",
  rolled_out: "var(--viz-value)",
};

/** Amounts read best with the number large and the currency quiet. */
function Amount({ dkk, locale }: { dkk: number; locale: UiLocale }) {
  const f = useFormat();
  // "DKK 12,770" in English, "12.770 kr." in Danish.
  return locale === "da" ? (
    <>
      {f.number(dkk)}
      <span className="ml-1 text-meta font-medium tracking-normal">kr.</span>
    </>
  ) : (
    <>
      <span className="mr-1 text-meta font-medium tracking-normal">DKK</span>
      {f.number(dkk)}
    </>
  );
}

/** The management dashboard for one period and set of departments. readOnly hides app-only links. */
export function DashboardView({ data, readOnly = false }: { data: Dashboard; readOnly?: boolean }) {
  const all = useT();
  const t = all.overview.dashboard;
  const f = useFormat();
  const locale = useLocale();
  const formatNumber = f.number;
  const formatDkk = f.dkk;
  // Links into the app keep the department filter, so drilling down shows the same slice.
  const deptParam = data.filters.depts.length ? `dept=${encodeURIComponent(data.filters.depts.join(","))}` : "";
  const link = (path: string, query = "") => {
    if (readOnly) return undefined;
    const q = [query, deptParam].filter(Boolean).join("&");
    return q ? `${path}?${q}` : path;
  };
  const prev = data.period.previous ? t.previous(data.period.previous.length) : "";
  const c = data.change;
  const single = data.period.months.length === 1;
  const stageLabel = (status: string) => (status === "all" ? t.allStages : (all.status[status as keyof typeof all.status] ?? status));

  return (
    <div className="flex flex-col gap-8">
      {/* The numbers first, in one strip, so they can be read in a glance. */}
      <section aria-label={t.keyFigures} className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiTile
          value={<Amount dkk={roundEstimate(data.hero.valueDelivered)} locale={locale} />}
          label={t.valueDelivered}
          note={t.hoursSaved(formatNumber(roundEstimate(data.hero.hoursProduction) + roundEstimate(data.hero.hoursPilot)))}
          delta={c && <Delta change={c.valueDelivered} format={formatDkk} upIsGood period={prev} />}
          trend={data.trend.map((m) => m.valueDelivered)}
          color="var(--viz-value)"
        />
          <KpiTile
            value={data.pipeline[0].count}
            label={t.useCasesFound}
            href={link("/ideas")}
            delta={c && <Delta change={c.collected} format={(n) => String(n)} upIsGood period={prev} />}
            trend={data.trend.map((m) => m.collected)}
            color="var(--viz-info)"
          />
          <KpiTile
            value={<Amount dkk={Math.round(data.spend.total)} locale={locale} />}
            label={t.spentOnAi}
            href={link("/register", "sort=cost")}
            delta={c && <Delta change={c.spendTotal} format={formatDkk} upIsGood={false} period={prev} />}
            trend={data.trend.map((m) => m.spend)}
            color="var(--viz-spend)"
          />
          <KpiTile
            value={data.live.production + data.live.pilot}
            label={t.runningNow}
            note={t.runningNote(data.live.production, data.live.pilot)}
            href={link("/ideas", "status=pilot")}
            trend={data.trend.map((m) => m.live)}
            color="var(--viz-value)"
          />
      </section>

      <div className="grid gap-3 md:grid-cols-2">
        <ChartCard
          title={t.byStage}
          table={{ header: [t.stage, t.useCases, t.hoursAYear], rows: data.pipeline.map((p) => [stageLabel(p.status), p.count, formatNumber(p.hours)]) }}
        >
          {data.pipeline[0].count === 0 ? (
            <p className="rounded-lg border border-dashed border-line-strong px-4 py-8 text-center text-small text-ink-muted">{t.noUseCases}</p>
          ) : (
            <BarList
              rows={data.pipeline.map((p) => ({
                key: p.stage,
                label: stageLabel(p.status),
                value: p.count,
                valueLabel: String(p.count),
                muted: p.status === "stopped",
                fill: STAGE_FILL[p.status] ?? "var(--viz-context)",
                tip: [
                  { value: `${p.count}`, label: t.useCaseCount(p.count) },
                  { value: t.hours(formatNumber(p.hours)), label: t.aYear },
                ],
                href: link("/ideas", p.status === "all" ? "" : `status=${p.status}`),
              }))}
            />
          )}
        </ChartCard>

        <ChartCard
          title={t.spendTitle}
          subtitle={
            <>
              <b className="text-ink">{formatDkk(Math.round(data.spend.latestDkk))}</b>{" "}
              {t.spendSubtitle(
                monthYear(data.period.months[data.period.months.length - 1], f.month),
                formatDkk(Math.round(data.spend.licenceDkk)),
                formatDkk(Math.round(data.spend.modelDkkLive)),
              )}
            </>
          }
          table={{
            header: [t.month, t.licences, t.models, t.total],
            rows: data.spend.months.map((m) => [
              monthYear(m.month, f.month),
              formatDkk(Math.round(m.licences)),
              formatDkk(Math.round(m.models)),
              formatDkk(Math.round(m.dkk)),
            ]),
          }}
        >
          {single ? (
            // One month is a number, not a chart.
            <div className="flex flex-col gap-1 py-6">
              <span className="text-kpi">{formatDkk(Math.round(data.spend.latestDkk))}</span>
              <span className="text-small text-ink-muted">{t.thisMonth}</span>
            </div>
          ) : (
            <ColumnChart
              data={data.spend.months.map((m) => ({ label: monthLabel(m.month, f.month), value: Math.round(m.dkk), detail: t.spendDetail(formatDkk(Math.round(m.licences)), formatDkk(Math.round(m.models))) }))}
              format={formatDkk}
              accent="var(--viz-spend)"
            />
          )}
        </ChartCard>

        <ChartCard
          title={t.biggestCosts}
          subtitle={t.fromBooks}
          action={
            !readOnly && (
              <Link href={link("/register", "sort=cost") ?? "/register"} className="min-h-[36px] rounded-sm px-2 py-2 text-meta font-medium text-ink underline underline-offset-2 hover:bg-fill-hover">
                {t.allTools}
              </Link>
            )
          }
          table={{ header: [t.tool, t.inPeriod, t.aMonth, t.users], rows: data.spend.topTools.map((tool) => [tool.name, formatDkk(tool.periodCost), formatDkk(tool.monthlyCost), tool.userCount]) }}
        >
          {data.spend.topTools.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line-strong px-4 py-8 text-center text-small text-ink-muted">{t.noTools}</p>
          ) : (
            <BarList
              rows={data.spend.topTools.map((tool) => ({
                key: tool.id,
                label: tool.name,
                value: tool.periodCost,
                valueLabel: formatDkk(tool.periodCost),
                tip: [
                  { value: formatDkk(tool.monthlyCost), label: t.perMonth },
                  { value: `${tool.userCount}`, label: t.userCount(tool.userCount) },
                ],
                href: link("/register", `id=${tool.id}`),
              }))}
              accent="var(--viz-spend)"
            />
          )}
        </ChartCard>

        <section aria-labelledby="gov-title" className="flex flex-col gap-3 glass rounded-2xl bg-surface-100 p-5 shadow-ring-1">
          <div className="flex flex-col gap-0.5">
            <h2 id="gov-title" className="text-card-title">
              {t.register}
            </h2>
            <p className="text-meta text-ink-muted">{t.toolsInUse(data.governance.tools)}</p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <KpiTile value={data.governance.withoutOwner} label={t.noOwner} href={link("/register", "owner=no")} attention={!!data.governance.withoutOwner} />
            <KpiTile value={data.governance.highRisk} label={all.risk.high_risk} href={link("/register", "risk=high_risk,prohibited")} attention={!!data.governance.highRisk} />
            <KpiTile value={data.governance.art50} label={all.risk.art50} href={link("/register", "risk=art50")} />
          </div>
        </section>
      </div>
    </div>
  );
}
