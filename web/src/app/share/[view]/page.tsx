import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShareShell } from "@/components/share/share-shell";
import { IdeasTable } from "@/components/table/ideas-table";
import { RegisterTable } from "@/components/table/register-table";
import { getOrganization, getTools, getUseCases } from "@/lib/data";
import { getFormat, getLocale, getT } from "@/lib/i18n/server";
import {
  applyIdeasView,
  applyRegisterView,
  describeIdeasView,
  describeRegisterView,
  parseIdeasView,
  parseRegisterView,
} from "@/lib/views";

// A read-only live view the AI lead can send to anyone: a manager, the board, the DPO.
// Rendered fresh on every visit, so it always shows today's numbers.
export const dynamic = "force-dynamic";

const KINDS = ["ideas", "register"] as const;
type Kind = (typeof KINDS)[number];
const isKind = (v: string): v is Kind => (KINDS as readonly string[]).includes(v);

type Props = { params: Promise<{ view: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ view }, t] = await Promise.all([params, getT()]);
  const title = isKind(view) ? t.share.titles[view] : t.share.sharedView;
  return { title: `${title} · Bacon`, robots: { index: false, follow: false } };
}

function toSearchParams(raw: Record<string, string | string[] | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) if (typeof v === "string") p.set(k, v);
  return p;
}

export default async function SharePage({ params, searchParams }: Props) {
  const [{ view }, raw, org, all, f, locale] = await Promise.all([params, searchParams, getOrganization(), getT(), getFormat(), getLocale()]);
  if (!isKind(view)) notFound();
  const kind = view;
  const t = all.share;
  const query = toSearchParams(raw);

  let subtitle: string;
  let figures: { value: string; label: string }[];
  let table: React.ReactNode;

  if (kind === "ideas") {
    const v = parseIdeasView(query);
    const useCases = await getUseCases();
    const result = applyIdeasView(useCases, v);
    subtitle = describeIdeasView(v, locale);
    figures = [
      { value: f.number(result.rows.length), label: t.useCases },
      { value: t.hours(f.number(result.hours)), label: t.couldSave },
      { value: f.number(result.rows.filter((u) => !u.ownerName).length), label: t.withoutOwner },
    ];
    table = <IdeasTable rows={result.rows} maxHours={Math.max(...useCases.map((u) => u.estHoursPerYear), 1)} />;
  } else {
    const v = parseRegisterView(query);
    const result = applyRegisterView(await getTools(), v);
    subtitle = describeRegisterView(v, locale);
    figures = [
      { value: f.number(result.rows.length), label: t.aiTools },
      { value: f.number(result.withoutOwner), label: t.withoutOwner },
      { value: f.dkk(result.monthlyCost), label: t.aMonth },
    ];
    table = <RegisterTable rows={result.rows} />;
  }

  const appPath = `/${kind}${query.toString() ? `?${query}` : ""}`;

  return (
    <ShareShell title={`${t.titles[kind]} · ${org.name}`} subtitle={subtitle} appPath={appPath}>
      <section aria-label={t.keyFigures} className="grid grid-cols-1 gap-6 border-t border-line-strong pt-6 sm:grid-cols-3">
        {figures.map((f) => (
          <div key={f.label} className="flex flex-col gap-1">
            <span className="text-kpi">{f.value}</span>
            <span className="text-small text-ink-muted">{f.label}</span>
          </div>
        ))}
      </section>
      {table}
    </ShareShell>
  );
}
