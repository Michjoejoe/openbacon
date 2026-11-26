import Link from "next/link";
import type { ReactNode } from "react";
import { getLocale, getT } from "@/lib/i18n/server";
import { Wordmark } from "../brand";
import { PrintButton } from "../table/print-button";

// The frame around every read-only share page: brand, print, a way into the app, and a
// "Live" stamp so the reader knows the numbers are current.
export async function ShareShell({ title, subtitle, appPath, children }: { title: string; subtitle: string; appPath: string; children: ReactNode }) {
  const [locale, all] = await Promise.all([getLocale(), getT()]);
  const t = all.share;
  const updated = new Intl.DateTimeFormat(locale === "da" ? "da-DK" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Copenhagen" }).format(new Date());
  return (
    <div className="min-h-screen bg-surface-000">
      <header className="border-b border-line bg-surface-000">
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-8">
          <div className="flex items-center gap-3">
            <Wordmark className="text-[22px]" />
            <span className="text-meta text-ink-muted">{t.sharedFrom}</span>
          </div>
          <div className="flex items-center gap-2">
            <PrintButton />
            <Link href={appPath} className="no-print inline-flex min-h-control items-center rounded-pill bg-primary px-4 text-small font-medium text-primary-ink no-underline hover:bg-primary-hover lg:min-h-10">
              {t.openInBacon}
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto flex max-w-[1100px] flex-col gap-8 px-4 py-8 md:px-8 md:py-12">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2 text-meta">
            <span className="inline-flex items-center gap-1.5 rounded-pill bg-fill-active px-2.5 py-1 font-medium text-ink-soft">
              <span className="h-2 w-2 rounded-pill bg-signal-live" aria-hidden="true" />
              {t.live}
            </span>
            <span className="text-ink-muted">{t.updated(updated)}</span>
          </div>
          <h1 className="text-page-title text-ink-strong">{title}</h1>
          <p className="text-body text-ink-muted">{subtitle}</p>
        </div>
        {children}
        <footer className="border-t border-line pt-5 text-meta leading-relaxed text-ink-muted">
          {t.footer}
        </footer>
      </main>
    </div>
  );
}
