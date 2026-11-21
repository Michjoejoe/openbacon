import type { Metadata } from "next";
import { Suspense } from "react";
import { IdeasViewPage } from "@/components/table/ideas-view";
import { getAccount } from "@/lib/account";
import { getT } from "@/lib/i18n/server";
import { getCatalogue } from "@/lib/mapping/use-cases";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: `${t.nav.ideas} · Bacon` };
}

export default async function IdeasPage() {
  const [{ useCases, progress }, account] = await Promise.all([getCatalogue(), getAccount()]);
  const editable = !!account && !account.demo && account.role === "admin";
  // The view reads its filters from the address, which needs a Suspense boundary.
  return (
    <Suspense>
      <IdeasViewPage useCases={useCases} progress={progress} editable={editable} owners={account?.members.map((m) => ({ id: m.id, name: m.name })) ?? []} />
    </Suspense>
  );
}
