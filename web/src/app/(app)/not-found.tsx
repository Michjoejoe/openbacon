import { SnoutAvatar } from "@/components/brand";
import { ButtonLink } from "@/components/ui";
import { getT } from "@/lib/i18n/server";

// A missing page inside the app keeps the dark shell around it; the root not-found covers the rest.
export default async function AppNotFound() {
  const t = await getT();
  return (
    <main className="mx-auto flex max-w-[480px] flex-col items-center gap-4 py-16 text-center">
      <SnoutAvatar />
      <h1 className="text-page-title text-ink-strong">{t.shell.notFoundHeading}</h1>
      <p className="text-body text-ink-muted">{t.shell.notFoundText}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <ButtonLink href="/">{t.shell.goToOverview}</ButtonLink>
        <ButtonLink href="/start" variant="secondary">
          {t.nav.start}
        </ButtonLink>
      </div>
    </main>
  );
}
