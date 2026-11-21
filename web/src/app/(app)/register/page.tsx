import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterViewPage } from "@/components/table/register-view";
import { ButtonLink, PageIntro } from "@/components/ui";
import { getAccount } from "@/lib/account";
import { getMembers, getTools } from "@/lib/data";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: `${t.nav.register} · Bacon` };
}

export default async function RegisterPage() {
  const [tools, members, account, t] = await Promise.all([getTools(), getMembers(), getAccount(), getT()]);

  // Tools aren't read from a real organisation's sources yet, so never show test data as theirs.
  if (account && !account.demo) {
    return (
      <main className="flex flex-col gap-6">
        <PageIntro eyebrow={t.nav.register} title={t.register.empty.title}>
          {t.register.empty.body}
        </PageIntro>
        {account.role === "admin" && (
          <ButtonLink href="/connections" className="self-start">
            {t.register.empty.connect}
          </ButtonLink>
        )}
      </main>
    );
  }

  // The view reads its filters from the address, which needs a Suspense boundary.
  return (
    <Suspense>
      <RegisterViewPage tools={tools} members={members.map((m) => m.name)} />
    </Suspense>
  );
}
