import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Onboarding, type OnboardingStep } from "@/components/onboarding";
import { OrgChooser } from "@/components/org-chooser";
import { nameFromDomain, workDomain } from "@/lib/auth/domain";
import { getSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getConnections, getOrganization, getTeams } from "@/lib/data";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).onboarding.metaTitle };
}

const steps: OnboardingStep[] = ["welcome", "company", "about", "departments", "goals", "sources", "interviews", "ready"];

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  const session = await getSession();
  if (session.mode === "signed-out") redirect("/login?next=/onboarding");

  // Setup is for admins. Viewers have nothing to change here.
  if (session.mode === "signed-in" && session.memberships[0]?.role === "viewer") redirect("/");

  // First sign-in: no organisation yet. Join the company's, or create one.
  if (session.mode === "signed-in" && session.memberships.length === 0) {
    const supabase = (await createClient())!;
    const [{ data: suggested }, { data: requests }] = await Promise.all([
      supabase.rpc("suggested_organization"),
      supabase.from("join_requests").select("org_id"),
    ]);
    const domain = workDomain(session.user.email);
    const org = (suggested as { id: string; name: string }[] | null)?.[0] ?? null;
    const pending = (requests ?? []).map((r) => r.org_id as string);
    return (
      <OrgChooser
        choice={{
          name: session.user.name,
          email: session.user.email,
          suggested: org,
          pending,
          domain,
          defaultName: domain ? nameFromDomain(domain) : "",
        }}
      />
    );
  }

  const [{ step }, org, teams, connections] = await Promise.all([
    searchParams,
    getOrganization(),
    getTeams(),
    getConnections(),
  ]);
  const initialStep = steps.includes(step as OnboardingStep) ? (step as OnboardingStep) : "welcome";

  return (
    <Onboarding
      initialStep={initialStep}
      defaults={{ name: org.name, size: org.size }}
      teams={teams}
      sources={connections.map((c) => ({ id: c.provider, name: c.name, kind: c.kind, scopes: c.scopes }))}
    />
  );
}
