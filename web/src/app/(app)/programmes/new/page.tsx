import type { Metadata } from "next";
import { NewProgramme } from "@/components/programmes/new-programme";
import { requireAdmin } from "@/lib/auth/guard";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).programmes.metaTitle };
}

export default async function NewProgrammePage() {
  await requireAdmin();
  // Next Monday, so the programme starts on a fresh week.
  const now = new Date();
  const days = ((8 - now.getUTCDay()) % 7) || 7;
  const monday = new Date(now.getTime() + days * 86_400_000).toISOString().slice(0, 10);
  return <NewProgramme suggestedStart={monday} />;
}
