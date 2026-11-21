import type { Metadata } from "next";
import { StartPlanPage } from "@/components/start-plan";
import { requireAdmin } from "@/lib/auth/guard";
import { getAccount } from "@/lib/account";
import { getT } from "@/lib/i18n/server";
import { getConnections, getMembers, getOrganization, getTools, getWeeklyDecisions } from "@/lib/data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).onboarding.startMetaTitle };
}

// Bacon's suggested owner per team. The AI lead approves or changes it.
const suggestedOwnerByTeam: Record<string, string> = {
  Marketing: "Line H.",
  "Customer service": "Mads P.",
  IT: "Jonas K.",
  Engineering: "Sofie M.",
};

export default async function Page() {
  await requireAdmin();
  const [org, account, tools, members, connections, decisions] = await Promise.all([
    getOrganization(),
    getAccount(),
    getTools(),
    getMembers(),
    getConnections(),
    getWeeklyDecisions(),
  ]);

  return (
    <StartPlanPage
      org={{ name: account?.org.name ?? org.name, size: account?.org.size ?? org.size }}
      ownerless={tools
        .filter((t) => !t.ownerName)
        .map((t) => ({ id: t.id, name: t.name, team: t.team, suggested: suggestedOwnerByTeam[t.team] ?? "Sofie M." }))}
      members={members.map((m) => m.name)}
      connections={connections.map((c) => ({ id: c.provider, name: c.name, kind: c.kind, scopes: c.scopes }))}
      decision={decisions[0]}
    />
  );
}
