import type { Metadata } from "next";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { ShareShell } from "@/components/share/share-shell";
import { describeFilters, filtersToParams, parseFilters } from "@/lib/dashboard-filters";
import { getDashboard, getOrganization } from "@/lib/data";
import { getLocale, getT } from "@/lib/i18n/server";

// The dashboard as a live link for management and the board, with the sender's filters.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: `${t.share.dashboardTitle} · Bacon`, robots: { index: false, follow: false } };
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: Props) {
  const raw = await searchParams;
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) if (typeof v === "string") query.set(k, v);
  const filters = parseFilters(query);
  const [org, data, t, locale] = await Promise.all([getOrganization(), getDashboard(filters), getT(), getLocale()]);
  const params = filtersToParams(filters).toString();

  return (
    <ShareShell title={t.overview.title(org.name)} subtitle={describeFilters(filters, data.period.months, locale)} appPath={params ? `/?${params}` : "/"}>
      <DashboardView data={data} readOnly />
    </ShareShell>
  );
}
