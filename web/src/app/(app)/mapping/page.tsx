import type { Metadata } from "next";
import QRCode from "qrcode";
import { MappingRunning, StartMapping } from "@/components/mapping/start-mapping";
import { getAccount } from "@/lib/account";
import { requireAdmin } from "@/lib/auth/guard";
import { getTeams } from "@/lib/data";
import { getT } from "@/lib/i18n/server";
import { getRound, savedTeams } from "@/lib/mapping/round";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).mapping.metaTitle };
}

export default async function MappingPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  await requireAdmin();
  const [current, demoTeams, saved, account] = await Promise.all([getRound(), getTeams(), savedTeams(), getAccount()]);
  const fresh = (await searchParams).new !== undefined && !current?.round.open;
  if (!current || fresh) return <StartMapping teams={saved.length ? saved : demoTeams} language={account?.org.locale ?? "en"} />;

  const qrSvg = await QRCode.toString(current.url, { type: "svg", margin: 0 });
  return <MappingRunning {...current} orgName={account?.org.name ?? ""} language={account?.org.locale ?? "en"} qrSvg={qrSvg} />;
}
