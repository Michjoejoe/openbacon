import type { Dashboard } from "@/lib/dashboard";
import { describeFilters } from "@/lib/dashboard-filters";
import { getFormat, getLocale, getT } from "@/lib/i18n/server";
import { roundEstimate } from "@/lib/use-case-brief";
import { ShareMenu } from "../table/share-menu";

// Share the dashboard with management: a live link with the same filters, or the key numbers for an email.
export async function OverviewShare({ data, orgName, params }: { data: Dashboard; orgName: string; params: string }) {
  const [locale, all, f] = await Promise.all([getLocale(), getT(), getFormat()]);
  const t = all.overview.shareDashboard;
  const rows: (string | number)[][] = [
    [t.valueInPeriod, f.dkk(roundEstimate(data.hero.valueDelivered))],
    [t.valueAYear, f.dkk(roundEstimate(data.hero.runRate))],
    [t.useCasesFound, data.pipeline[0].count],
    [t.interviews, data.interviews.completed],
    [t.live, `${data.live.production} / ${data.live.pilot}`],
    [t.spent, f.dkk(Math.round(data.spend.total))],
    [t.tools, `${data.governance.tools} / ${data.governance.withoutOwner}`],
    [t.highRisk, data.governance.highRisk],
  ];
  return (
    <ShareMenu
      content={{
        livePath: `/share/overview${params ? `?${params}` : ""}`,
        title: all.overview.title(orgName),
        subtitle: describeFilters(data.filters, data.period.months, locale),
        summary: t.summary(f.dkk(roundEstimate(data.hero.valueDelivered))),
        header: [t.measure, t.value],
        rows,
        fileName: "bacon-dashboard",
      }}
    />
  );
}
