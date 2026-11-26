import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProgrammeReport } from "@/components/programmes/programme-report";
import { ShareShell } from "@/components/share/share-shell";
import { getFormat, getT } from "@/lib/i18n/server";
import { getSharedProgramme } from "@/lib/programmes/store";

// A programme's numbers for a project group, without login. The key is the only credential,
// and the owner can stop or replace it. Rendered fresh on every visit.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ key: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getSharedProgramme((await params).key);
  return { title: p ? `${p.name} · Bacon` : "Bacon", robots: { index: false, follow: false } };
}

export default async function SharedProgrammePage({ params }: Props) {
  const { key } = await params;
  const [t, format, p] = await Promise.all([getT(), getFormat(), getSharedProgramme(key)]);
  if (!p) notFound();
  const d = t.programmes.detail;

  return (
    <ShareShell title={d.sharedTitle(p.name)} subtitle={d.sharedSubtitle(format.date(p.startsOn), format.date(p.endsOn))} appPath={`/programmes/${p.id}`}>
      <ProgrammeReport p={p} t={t} format={format} />
    </ShareShell>
  );
}
