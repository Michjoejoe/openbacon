import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UseCasePage } from "@/components/use-case/use-case-page";
import { getAccount } from "@/lib/account";
import { getBrief, getUseCases } from "@/lib/data";
import { getT } from "@/lib/i18n/server";
import { getUseCaseDetail } from "@/lib/mapping/use-cases";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const [account, t] = await Promise.all([getAccount(), getT()]);
  const title = account && !account.demo ? (await getUseCaseDetail(id))?.useCase.title : (await getUseCases()).find((u) => u.id === id)?.title;
  return { title: `${title ?? t.nav.useCase} · Bacon` };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  const account = await getAccount();

  // A real organisation: its own use case, brief and pilot from the database.
  if (account && !account.demo) {
    const detail = await getUseCaseDetail(id);
    if (!detail) notFound();
    return (
      <UseCasePage
        useCase={detail.useCase}
        draft={detail.brief}
        live={{
          owners: account.role === "admin" ? account.members.map((m) => ({ id: m.id, name: m.name })) : [],
          pilot: detail.pilot,
          evidence: detail.findings.length,
        }}
      />
    );
  }

  const [useCases, draft] = await Promise.all([getUseCases(), getBrief(id)]);
  const useCase = useCases.find((u) => u.id === id);
  if (!useCase || !draft) notFound();
  return <UseCasePage useCase={useCase} draft={draft} />;
}
