"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { breadcrumbs, currentItem } from "@/lib/nav";
import { useT } from "@/lib/i18n/client";
import { usePageCrumbs } from "./crumbs";

/**
 * The bar above the work area: where you are. Phones already name the page in MobileBar,
 * so there it only shows the way back. Questions about the data go through MCP, not the app.
 */
export function TopBar() {
  const t = useT();
  const pathname = usePathname();
  const here = currentItem(pathname);
  // A detail page may name itself and its parents; only trust names meant for this URL.
  const named = usePageCrumbs();
  const pageCrumbs = here && named && named[named.length - 1]?.href === pathname ? [{ label: t.nav[here.key], href: here.href }, ...named] : null;
  const crumbs = pageCrumbs ?? breadcrumbs(pathname, t.nav);
  if (crumbs.length === 0 && !here) return null;

  return (
    <div className={`glass-bar z-10 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-2.5 md:px-8 lg:sticky lg:top-0 lg:flex lg:min-h-[66px] lg:py-3.5 ${crumbs.length === 0 ? "hidden" : "flex"}`}>
      <nav aria-label={t.shell.breadcrumb} className="min-w-0">
        <ol className="flex flex-wrap items-center gap-1.5 text-meta">
          {crumbs.length === 0 && here && (
            <li aria-current="page" className="text-ink-subtle">
              {t.nav[here.key]}
            </li>
          )}
          {crumbs.map((crumb, i) =>
            i === crumbs.length - 1 ? (
              <li key={`${i}-${crumb.href}`} aria-current="page" className="truncate font-medium text-ink-strong">
                {crumb.label}
              </li>
            ) : (
              <li key={`${i}-${crumb.href}`} className="flex items-center gap-1.5">
                <Link
                  href={crumb.href}
                  className="inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-ink-subtle no-underline hover:bg-fill-hover hover:text-ink lg:min-h-9"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M15 6l-6 6 6 6" />
                  </svg>
                  {crumb.label}
                </Link>
                <span aria-hidden="true" className="text-ink-subtle">
                  /
                </span>
              </li>
            ),
          )}
        </ol>
      </nav>
    </div>
  );
}
