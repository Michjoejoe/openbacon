import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/copy-button";
import { SetCrumbs } from "@/components/crumbs";
import { AddCompanies } from "@/components/programmes/import-companies";
import { ShareControl } from "@/components/programmes/programme-actions";
import { OpenConversations, ProgrammePeople } from "@/components/programmes/programme-people";
import { ProgrammeReport } from "@/components/programmes/programme-report";
import { ProgrammeSteps } from "@/components/programmes/programme-steps";
import { Badge, buttonClass, Card, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/guard";
import { getFormat, getT } from "@/lib/i18n/server";
import { getProgramme } from "@/lib/programmes/store";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ id }, t] = await Promise.all([params, getT()]);
  const p = await getProgramme(id);
  return { title: p ? `${p.name} · Bacon` : t.programmes.metaTitle };
}

export default async function ProgrammePage({ params }: Props) {
  await requireAdmin();
  const { id } = await params;
  const [t, format, p] = await Promise.all([getT(), getFormat(), getProgramme(id)]);
  if (!p) notFound();
  const d = t.programmes.detail;
  const f = t.programmes.flow;
  const owner = p.role === "owner";
  const empty = p.participantList.length === 0;
  // Sharing and exporting wait until there is something to share.
  const hasData = p.numbers.baselineDone > 0 || p.numbers.weeks.some((w) => w.answered > 0);
  const people = { id: p.id, name: p.name, locale: p.locale, scope: p.scope, participantList: p.participantList, numbers: p.numbers };
  const canAdd = owner && p.scope === "cluster" && !p.example;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={`${t.programmes.scope[p.scope]} · ${t.programmes.mode[p.respondentMode]}`}
        title={p.name}
        meta={`${format.date(p.startsOn)}–${format.date(p.endsOn)} · ${t.programmes.participants(p.participants)}`}
        actions={p.example ? <Badge>{t.programmes.example}</Badge> : <Badge>{t.programmes.status[p.status]}</Badge>}
      />

      <SetCrumbs crumbs={[{ label: p.name, href: `/programmes/${p.id}` }]} />
      {/* Where it stands and what to do next comes first; results and sharing follow the data. */}
      {owner && <ProgrammeSteps p={p} t={f} />}
      {/* The same key in both places: the import keeps its state when the page rearranges after the first companies. */}
      {canAdd && empty && <AddCompanies key="add" programmeId={p.id} existing={[]} />}
      {owner && !empty && <ProgrammePeople p={people} now={new Date().toISOString()} />}
      {owner && !empty && <OpenConversations p={people} />}
      {canAdd && !empty && <AddCompanies key="add" programmeId={p.id} existing={p.participantList.map((x) => x.name)} />}

      {/* A company that takes part finds its own page's link here. */}
      {!owner && p.participantList.some((x) => x.links.length > 0) && (
        <Card className="flex flex-col gap-3 p-5 md:p-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-card-title text-ink-strong">{d.links}</h2>
            <p className="text-meta text-ink-subtle">{d.linksHelp}</p>
          </div>
          <ul className="flex flex-col">
            {p.participantList.flatMap((person) =>
              person.links.map((link) => (
                <li key={link.url} className="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0">
                  <span className="min-w-0 flex-1 truncate text-small text-ink">{link.team ?? person.name}</span>
                  <CopyButton text={link.url} label={d.copy} copiedLabel={d.copied} failedLabel={d.copyFailed} />
                </li>
              )),
            )}
          </ul>
        </Card>
      )}

      {hasData ? (
        <ProgrammeReport p={p} t={t} format={format} companyHref={owner ? (orgId) => `/programmes/${p.id}/${encodeURIComponent(orgId)}` : undefined} />
      ) : (
        <p className="rounded-xl border border-dashed border-line-strong px-5 py-4 text-small text-ink-muted">{f.resultsLater}</p>
      )}

      <details className="group rounded-2xl bg-surface-100 px-5 shadow-ring-1 md:px-6">
        <summary className="flex min-h-control cursor-pointer items-center py-3 text-small font-medium text-ink-strong">{d.glossary.title}</summary>
        <dl className="grid gap-x-6 gap-y-3 pb-5 sm:grid-cols-[max-content_1fr]">
          {d.glossary.items.map((item) => (
            <div key={item.term} className="contents">
              <dt className="text-small font-medium text-ink-strong">{item.term}</dt>
              <dd className="m-0 text-small text-ink-muted">{item.text}</dd>
            </div>
          ))}
        </dl>
      </details>

      {owner && (hasData || p.shareUrl) && <ShareControl programmeId={p.id} url={p.shareUrl} />}

      {hasData && (
        <Card as="section" className="flex flex-col gap-3 p-5 md:p-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-card-title text-ink-strong">{d.export.title}</h2>
          <p className="text-meta text-ink-subtle">{d.export.text}</p>
        </div>
        {/* A plain link, not next/link: it is a file, and must not be prefetched. */}
        <a href={`/api/programmes/${encodeURIComponent(p.id)}/export`} download className={buttonClass("secondary", "md", "self-start")}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
          </svg>
          {d.export.button}
        </a>
        </Card>
      )}
    </div>
  );
}
