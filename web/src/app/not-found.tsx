import type { Metadata } from "next";
import Link from "next/link";
import { Mascot, Wordmark } from "@/components/brand";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: `${t.shell.notFoundTitle} · Bacon` };
}

export default async function NotFound() {
  const t = await getT();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line bg-surface-100 px-4 py-3 md:px-8">
        <Link href="/" aria-label={t.shell.home} className="no-underline">
          <Wordmark className="text-[22px]" />
        </Link>
      </header>
      <main className="mx-auto flex max-w-[480px] flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <Mascot scene="scenes/scene-5-coffee" width={150} />
        <h1 className="text-page-title text-ink-strong">{t.shell.notFoundHeading}</h1>
        <p className="text-body text-ink-muted">{t.shell.notFoundText}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Link href="/" className="inline-flex min-h-control items-center rounded-pill bg-primary px-4 text-small font-medium text-primary-ink no-underline hover:bg-primary-hover">
            {t.shell.goToOverview}
          </Link>
          <Link href="/start" className="inline-flex min-h-control items-center rounded-pill border border-line-control bg-surface-200 px-4 text-small font-medium text-ink-strong no-underline hover:bg-surface-300">
            {t.nav.start}
          </Link>
        </div>
      </main>
    </div>
  );
}
