import { DashboardView } from "@/components/dashboard/dashboard-view";
import { FilterBar } from "@/components/dashboard/filter-bar";
import { OverviewShare } from "@/components/dashboard/overview-share";
import { DecisionCards } from "@/components/decision-cards";
import { OwnOverview } from "@/components/overview/own-overview";
import { PageHeader } from "@/components/ui";
import { getAccount } from "@/lib/account";
import { filtersToParams, parseFilters } from "@/lib/dashboard-filters";
import { getDashboard, getOrganization, getWeeklyDecisions } from "@/lib/data";
import { getT } from "@/lib/i18n/server";
import { getPilots } from "@/lib/mapping/pilots";
import { getRound } from "@/lib/mapping/round";
import { getCatalogue } from "@/lib/mapping/use-cases";
import { getCollected } from "@/lib/mapping/collected";
import { getComparison } from "@/lib/mapping/compare";
import { redirect } from "next/navigation";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// What needs the AI lead this week comes first, then the whole picture.
export default async function Overview({ searchParams }: Props) {
  const raw = await searchParams;
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) if (typeof v === "string") query.set(k, v);
  const filters = parseFilters(query);

  // A real organisation only ever sees its own numbers: first the mapping, then what it found.
  const account = await getAccount();
  if (account && !account.demo) {
    const current = await getRound();
    if (!current && account.role === "admin") redirect("/mapping");
    const [{ useCases }, pilots, collected, progress] = await Promise.all([getCatalogue(), getPilots(), getCollected(), getComparison()]);
    return (
      <OwnOverview
        orgName={account.org.name}
        isAdmin={account.role === "admin"}
        current={current}
        useCases={useCases}
        pilots={pilots}
        today={new Date().toISOString().slice(0, 10)}
        collected={collected}
        progress={progress}
      />
    );
  }

  const [org, data, decisions, t] = await Promise.all([getOrganization(), getDashboard(filters), getWeeklyDecisions(), getT()]);

  return (
    <main className="flex flex-col gap-6">
      <PageHeader
        title={t.overview.title(org.name)}
        meta={t.overview.exampleMeta(org.weekLabel)}
        actions={
          <>
            <OverviewShare data={data} orgName={org.name} params={filtersToParams(filters).toString()} />
          </>
        }
      />

      <section aria-labelledby="decisions-title" className="flex flex-col gap-3">
        <h2 id="decisions-title" className="text-card-title">
          {t.overview.decisionsTitle}
        </h2>
        <DecisionCards decisions={decisions} />
      </section>

      <div className="flex flex-col gap-5 border-t border-line pt-6">
        <FilterBar filters={filters} departments={data.departments} months={data.period.months} available={data.period.available} />
        <DashboardView data={data} />
      </div>

    </main>
  );
}
