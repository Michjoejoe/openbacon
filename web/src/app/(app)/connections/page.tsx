import type { Metadata } from "next";
import { ConnectionsOverview } from "@/components/connections-overview";
import { requireAdmin } from "@/lib/auth/guard";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).connections.metaTitle };
}

export default async function Page() {
  await requireAdmin();
  return <ConnectionsOverview />;
}
