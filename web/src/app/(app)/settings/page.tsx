import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ProfileSettings } from "@/components/company/profile-settings";
import { DepartmentsSettings } from "@/components/departments-settings";
import { getAccount } from "@/lib/account";
import { getSession } from "@/lib/auth/session";
import { SectionNav } from "@/components/section-nav";
import { StartPlanSettings } from "@/components/start-plan-settings";
import { Badge, PageIntro } from "@/components/ui";
import { redirect } from "next/navigation";
import { getBilling } from "@/lib/data";
import { getFormat, getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { MemberInvites, type JoinRequest } from "./member-invites";
import { PasswordForm } from "./password-form";
import { MemberList, OrganisationForm, PrivacyForm, ProfileForm } from "./settings-forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).settings.metaTitle };
}

const SECTION_IDS = ["startPlan", "profile", "organisation", "members", "billing", "privacy"] as const;

export default async function SettingsPage() {
  const [session, account, billing, messages, format] = await Promise.all([getSession(), getAccount(), getBilling(), getT(), getFormat()]);
  const t = messages.settings;
  if (!account) redirect("/login");
  const { org, members } = account;
  const isAdmin = account.role === "admin";
  // Setting up is for admins.
  const sections = SECTION_IDS.filter((id) => isAdmin || id !== "startPlan").map((id) => ({ id, label: t.sections[id] }));

  let joinRequests: JoinRequest[] = [];
  if (isAdmin && account.orgId) {
    const supabase = await createClient();
    const { data } = (await supabase?.from("join_requests").select("id, display_name, email").eq("org_id", account.orgId).order("created_at")) ?? { data: null };
    joinRequests = (data ?? []).map((r) => ({ id: r.id, name: r.display_name, email: r.email }));
  }
  const usedShare = Math.min(100, Math.round((billing.interviewsUsed / billing.interviewsIncluded) * 100));

  return (
    <main className="flex flex-col gap-10">
      <PageIntro title={t.title} />

      <SectionNav sections={sections} label={t.sectionsLabel} />

      <div className="flex flex-col gap-4">
        {isAdmin && (
          <Section id="startPlan" title={t.sections.startPlan}>
            <StartPlanSettings />
          </Section>
        )}

        <Section id="profile" title={t.sections.profile}>
          <ProfileForm name={account.name} email={account.email} role={account.role} />
          {session.mode === "signed-in" && (
            <div className="mt-5">
              <PasswordForm email={session.user.email} />
            </div>
          )}
        </Section>

        <Section id="organisation" title={t.sections.organisation}>
          <OrganisationForm org={org} canEdit={isAdmin} />
          {isAdmin && (
            <>
              <ProfileSettings orgName={org.name} />
              <DepartmentsSettings companySize={org.size ?? 100} />
            </>
          )}
        </Section>

        <Section id="members" title={t.sections.members}>
          <MemberList members={members} canEdit={isAdmin} />
          {isAdmin && !account.demo && <MemberInvites requests={joinRequests} />}
        </Section>

        <Section id="billing" title={t.sections.billing}>
          {account.demo ? (
            <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <span className="text-small text-ink-muted">{t.billing.currentPlan}</span>
              <span className="text-card-title">{billing.plan}</span>
              <span className="text-small text-ink-muted">
                {t.billing.price(format.number(billing.pricePerMonthEur), billing.period === "yearly", billing.renewsOn)}
              </span>
            </div>
            <Badge>{t.billing.unlimitedUsers}</Badge>
          </div>
          <div className="mt-6 flex flex-col gap-2">
            <div className="flex justify-between text-small">
              <span>{t.billing.interviewsThisYear}</span>
              <span className="font-semibold">
                {t.billing.used(billing.interviewsUsed, billing.interviewsIncluded)}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label={t.billing.usedLabel}
              aria-valuenow={billing.interviewsUsed}
              aria-valuemin={0}
              aria-valuemax={billing.interviewsIncluded}
              className="h-3 overflow-hidden rounded-pill bg-surface-100"
            >
              <div className="h-full rounded-pill bg-primary" style={{ width: `${usedShare}%` }} />
            </div>
          </div>
          <Soon label={t.comingSoon}>{t.billing.invoices}</Soon>
            </>
          ) : (
            <p className="text-small text-ink-muted">{t.billing.noPlan}</p>
          )}
        </Section>

        <Section id="privacy" title={t.sections.privacy} note={t.privacy.note}>
          <Fields
            rows={[
              [t.privacy.rawAudio, t.privacy.rawAudioValue],
              [t.privacy.findings, t.privacy.findingsValue],
              [t.privacy.voice, t.privacy.voiceValue],
              [t.privacy.where, t.privacy.whereValue],
            ]}
          />
          <PrivacyForm minGroupSize={org.minGroupSize} canEdit={isAdmin} />
          <Soon label={t.comingSoon}>{t.privacy.exportDelete}</Soon>
        </Section>
      </div>
    </main>
  );
}

function Section({ id, title, note, children }: { id: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-36 rounded-xl border border-line bg-surface-100 p-6 md:p-7 lg:scroll-mt-20">
      <div className="mb-5 flex flex-col gap-1">
        <h2 id={`${id}-title`} className="text-card-title">
          {title}
        </h2>
        {note && <p className="text-small text-ink-muted">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function Fields({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid gap-x-6 sm:grid-cols-[200px_1fr]">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="pt-3 text-meta text-ink-muted sm:border-b sm:border-line sm:py-3">{label}</dt>
          <dd className="m-0 border-b border-line pb-3 text-small sm:py-3">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

// Actions that need sign-in or integrations, shown honestly instead of as dead buttons.
function Soon({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className="mt-4 flex flex-wrap items-center gap-2 text-small text-ink-muted">
      {children}
      <span className="rounded-xs bg-surface-200 px-2 py-0.5 text-caption font-medium text-ink-soft">{label}</span>
    </p>
  );
}
