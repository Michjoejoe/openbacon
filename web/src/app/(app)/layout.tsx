import { redirect } from "next/navigation";
import { MobileBar, Sidebar } from "@/components/sidebar";
import { CrumbsProvider } from "@/components/crumbs";
import { TopBar } from "@/components/top-bar";
import { getAccount } from "@/lib/account";
import { getSession } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";
import { getRound } from "@/lib/mapping/round";
import { listProgrammes } from "@/lib/programmes/store";
import { RoleProvider } from "@/lib/role-context";

// The signed-in app, dark (design v2): icon rail on desktop, top bar with menu on phones.
export default async function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [session, current, t] = await Promise.all([getSession(), getAccount(), getT()]);
  // The middleware already sends signed-out people to /login; this also covers people
  // without an organisation, who go to onboarding to create or join one.
  if (session.mode === "signed-out") redirect("/login");
  if (session.mode === "signed-in" && session.memberships.length === 0) redirect("/onboarding");

  if (!current) redirect("/login");

  // A real organisation's menu shows how its mapping is going, not the demo's start plan.
  const round = current.demo ? null : await getRound();
  const mappingBadge = current.demo
    ? undefined
    : !round
      ? t.shell.mappingStart
      : round.round.open
        ? `${round.progress.responses}${round.progress.people ? `/${round.progress.people}` : ""}`
        : round.round.published
          ? ""
          : t.shell.mappingPublish;

  // Indsats is for those who measure across several companies: it shows once there is one.
  const programmes = (await listProgrammes().catch(() => [])).length > 0;

  const account = {
    mappingBadge,
    programmes,
    name: current.name,
    email: current.email,
    role: current.role,
    orgName: current.org.name,
    orgSize: current.org.size,
    canSignOut: session.mode === "signed-in",
  };

  return (
    <div className="theme-dark ambient min-h-screen bg-surface-000 text-ink lg:flex">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-pill focus:bg-primary focus:px-4 focus:py-3 focus:text-small focus:font-semibold focus:text-primary-ink"
      >
        {t.nav.skipToContent}
      </a>
      <Sidebar account={account} />
      <CrumbsProvider>
        <div className="min-w-0 flex-1">
          <MobileBar account={account} />
          <TopBar />
          <div id="content" tabIndex={-1} className="mx-auto max-w-content px-4 pb-[72px] pt-6 outline-none md:px-8 lg:pt-7">
            <RoleProvider role={account.role}>{children}</RoleProvider>
          </div>
        </div>
      </CrumbsProvider>
    </div>
  );
}
