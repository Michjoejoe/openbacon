import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShareShell } from "@/components/share/share-shell";
import { EconomicsStrip, SectionBody } from "@/components/use-case/brief-view";
import { getBrief, getOrganization, getUseCases } from "@/lib/data";
import { getLocale, getT } from "@/lib/i18n/server";
import { SECTION_IDS, sectionTitle } from "@/lib/use-case-brief";

// A single use case, read-only, for managers, the DPO or a builder.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const [useCases, t] = await Promise.all([getUseCases(), getT()]);
  const useCase = useCases.find((u) => u.id === id);
  return { title: `${useCase?.title ?? t.nav.useCase} · Bacon`, robots: { index: false, follow: false } };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  const [useCases, draft, org, t, locale] = await Promise.all([getUseCases(), getBrief(id), getOrganization(), getT(), getLocale()]);
  const useCase = useCases.find((u) => u.id === id);
  if (!useCase || !draft) notFound();

  return (
    <ShareShell
      title={useCase.title}
      subtitle={[t.status[useCase.status], useCase.team, org.name, useCase.ownerName ? t.share.owner(useCase.ownerName) : null].filter(Boolean).join(" · ")}
      appPath={`/ideas/${useCase.id}`}
    >
      <EconomicsStrip brief={draft.brief} />
      <div className="flex flex-col gap-4">
        {SECTION_IDS.map((sid) => (
          <section key={sid} aria-labelledby={`sec-${sid}`} className="break-inside-avoid rounded-xl border border-line bg-surface-100 p-5 md:p-6">
            <h2 id={`sec-${sid}`} className="mb-4 text-card-title">
              {sectionTitle(sid, locale)}
            </h2>
            <SectionBody id={sid} brief={draft.brief} useCase={useCase} />
          </section>
        ))}
      </div>
    </ShareShell>
  );
}
