import type { Metadata } from "next";
import { ConsentCard } from "@/components/programmes/consent-card";
import { Badge, ButtonLink, Card, ListRow, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/guard";
import { getFormat, getT } from "@/lib/i18n/server";
import { listProgrammes, myParticipations } from "@/lib/programmes/store";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).programmes.metaTitle };
}

export default async function ProgrammesPage() {
  await requireAdmin();
  const [t, format, programmes, participations] = await Promise.all([getT(), getFormat(), listProgrammes(), myParticipations()]);
  const p = t.programmes;
  const owned = programmes.filter((x) => x.role === "owner");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={p.title}
        meta={p.intro}
        actions={
          <ButtonLink href="/programmes/new" variant={owned.length ? "secondary" : "primary"}>
            {/* The same plus as in the menu. */}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            {p.newProgramme}
          </ButtonLink>
        }
      />

      {participations.map((x) => (
        <ConsentCard key={x.programmeId} programmeId={x.programmeId} programme={x.programme} consent={x.consent} />
      ))}

      <Card className="px-5 py-2">
        {owned.length === 0 ? (
          <p className="py-4 text-body text-ink-muted">{p.empty}</p>
        ) : (
          <ul>
            {owned.map((x) => (
              <ListRow
                key={x.id}
                href={`/programmes/${x.id}`}
                title={x.name}
                meta={`${p.scope[x.scope]} · ${p.mode[x.respondentMode]} · ${format.date(x.startsOn)}–${format.date(x.endsOn)}`}
                end={
                  <>
                    <span className="text-meta text-ink-muted">{p.participants(x.participants)}</span>
                    <Badge size="sm">{p.status[x.status]}</Badge>
                  </>
                }
              />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
