import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ConnectionResults } from "@/components/connection-results";
import { getConnector } from "@/connectors";
import { requireAdmin } from "@/lib/auth/guard";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata({ params }: { params: Promise<{ provider: string }> }): Promise<Metadata> {
  const connector = getConnector((await params).provider);
  const t = (await getT()).connections;
  return { title: t.connectionTitle(connector?.name ?? t.connection) };
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ provider: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const [{ provider }, { error }] = await Promise.all([params, searchParams]);
  const connector = getConnector(provider);
  if (!connector) notFound();

  return (
    <ConnectionResults
      connector={{ id: connector.id, name: connector.name, permissions: connector.permissions }}
      error={error ?? null}
    />
  );
}
