import type { Metadata } from "next";
import { RoundsIndex } from "@/components/mapping/rounds-index";
import { StartMapping } from "@/components/mapping/start-mapping";
import { getAccount } from "@/lib/account";
import { requireAdmin } from "@/lib/auth/guard";
import { getTeams, getTools } from "@/lib/data";
import { getT } from "@/lib/i18n/server";
import { getRound, listRounds, savedTeams } from "@/lib/mapping/round";
import { listProgrammes } from "@/lib/programmes/store";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).mapping.metaTitle };
}

// Interviews: every round the organisation has run and where to start the next. The first time,
// or with ?new / ?follow, the set-up of a new round. Each round has its own page under /rounds.
export default async function MappingPage({ searchParams }: { searchParams: Promise<{ new?: string; follow?: string }> }) {
  await requireAdmin();
  const [current, demoTeams, saved, account, tools, params, rounds, programmes] = await Promise.all([
    getRound(),
    getTeams(),
    savedTeams(),
    getAccount(),
    getTools(),
    searchParams,
    listRounds(),
    listProgrammes().catch(() => []),
  ]);
  const open = !!current?.round.open;
  // A follow-up starts from the latest round once it has ended, and keeps its plan.
  const baseline = params.follow !== undefined && current && !open ? current.round : null;
  const starting = (params.new !== undefined || params.follow !== undefined) && !open;
  if (!current || starting) {
    return (
      <StartMapping
        teams={saved.length ? saved : demoTeams}
        language={account?.org.locale ?? "en"}
        tools={tools.map((t) => ({ name: t.name, users: t.userCount }))}
        canTest={!!process.env.ANTHROPIC_API_KEY}
        hasRounds={rounds.length > 0}
        baseline={baseline && { purpose: baseline.purpose, question: baseline.question, minutes: baseline.minutes, points: baseline.points, goal: baseline.goal, context: baseline.context }}
      />
    );
  }

  return <RoundsIndex rounds={rounds} people={current.progress.people || null} programmesHint={programmes.length === 0} />;
}
