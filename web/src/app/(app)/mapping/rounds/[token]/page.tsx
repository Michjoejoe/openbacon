import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { roundLabels } from "@/lib/mapping/round-labels";
import { SetCrumbs } from "@/components/crumbs";
import { RoundPager } from "@/components/mapping/round-nav";
import { getFormat } from "@/lib/i18n/server";
import { MappingRunning, RoundResult } from "@/components/mapping/start-mapping";
import { getAccount } from "@/lib/account";
import { requireAdmin } from "@/lib/auth/guard";
import { getT } from "@/lib/i18n/server";
import { getComparison } from "@/lib/mapping/compare";
import { getPointAnswers } from "@/lib/mapping/point-answers";
import { getRound, getRoundAt, listRounds } from "@/lib/mapping/round";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).mapping.metaTitle };
}

// One interview round. The latest gets the full page: the email, the link, the answers so far and
// sharing the result. Earlier rounds show what people said and, for a follow-up, the progress.
export default async function RoundPage({ params }: { params: Promise<{ token: string }> }) {
  await requireAdmin();
  const { token } = await params;
  const [loaded, latest, rounds, pointAnswers, comparison, account, t] = await Promise.all([
    getRoundAt(token),
    getRound(),
    listRounds(),
    getPointAnswers(token),
    getComparison(token),
    getAccount(),
    getT(),
  ]);
  if (!loaded) notFound();

  // Rounds are newest first: the one after this in the list is earlier, the one before is later.
  const format = await getFormat();
  const labels = roundLabels(rounds, { round: t.mapping.history.round, followUpN: t.mapping.index.followUpN });
  const at = rounds.findIndex((r) => r.token === token);
  const pagerRound = (i: number) => (rounds[i] ? { token: rounds[i].token, label: labels.get(rounds[i].token) ?? "", date: format.longDate(rounds[i].startedOn) } : null);
  const label = labels.get(token) ?? t.mapping.history.round;
  const nav = (
    <>
      <SetCrumbs crumbs={[{ label, href: `/mapping/rounds/${token}` }]} />
      <RoundPager earlier={at >= 0 ? pagerRound(at + 1) : null} later={at > 0 ? pagerRound(at - 1) : null} />
    </>
  );

  if (latest?.round.token === token) {
    const qrSvg = await QRCode.toString(loaded.url, { type: "svg", margin: 0 });
    return <MappingRunning {...loaded} orgName={account?.org.name ?? ""} language={account?.org.locale ?? "en"} qrSvg={qrSvg} comparison={comparison} pointAnswers={pointAnswers} footer={nav} />;
  }

  const summary = rounds[at];
  return (
    <RoundResult
      round={loaded.round}
      label={label}
      responses={loaded.progress.responses}
      startedOn={summary?.startedOn ?? loaded.round.deadline}
      pointAnswers={pointAnswers}
      comparison={comparison}
      pager={nav}
    />
  );
}
