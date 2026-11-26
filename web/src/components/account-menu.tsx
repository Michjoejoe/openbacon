"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "./ui";
import { useDismiss } from "./use-dismiss";
import { useT } from "@/lib/i18n/client";
import type { Messages } from "@/lib/i18n/messages";
import { initials } from "@/lib/text";

export type Account = {
  name: string;
  email: string;
  role: "admin" | "viewer";
  orgName: string;
  orgSize: number | null;
  // False in demo mode, where there is no one to sign out.
  canSignOut?: boolean;
  // A real organisation's mapping status for the menu, e.g. "2/66". Undefined in the demo.
  mappingBadge?: string;
  // Whether the organisation runs or takes part in a programme (Indsats). Hides it from the menu otherwise.
  programmes?: boolean;
};

const links: { href: string; label: (t: Messages) => string }[] = [
  { href: "/settings#profile", label: (t) => t.shell.profile },
  { href: "/settings#organisation", label: (t) => t.shell.organisation },
  { href: "/settings#members", label: (t) => t.shell.members },
  { href: "/settings#connections", label: (t) => t.nav.connections },
  { href: "/settings#billing", label: (t) => t.shell.billing },
  { href: "/settings#privacy", label: (t) => t.shell.privacy },
];

function MenuItems({ account, onNavigate }: { account: Account; onNavigate: () => void }) {
  const t = useT();
  return (
    <>
      <div className="flex flex-col px-3 pb-2 pt-1">
        <span className="text-small font-semibold text-ink-strong">{account.name}</span>
        <span className="truncate text-meta text-ink-muted">{account.email}</span>
      </div>
      <ul className="flex flex-col border-t border-line py-1.5">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              onClick={onNavigate}
              className="flex min-h-control items-center rounded-md px-3 text-small text-ink no-underline hover:bg-fill-hover"
            >
              {link.label(t)}
            </Link>
          </li>
        ))}
      </ul>
      <ul className="flex flex-col border-t border-line pt-1.5">
        {account.role === "admin" && (
          <li>
            <Link
              href="/onboarding"
              onClick={onNavigate}
              className="flex min-h-control items-center rounded-md px-3 text-small text-ink no-underline hover:bg-fill-hover"
            >
              {t.shell.runSetupAgain}
            </Link>
          </li>
        )}
        <li>
          <a
            href="mailto:hello@heybacon.ai"
            className="flex min-h-control items-center rounded-md px-3 text-small text-ink no-underline hover:bg-fill-hover"
          >
            {t.shell.help}
          </a>
        </li>
        <li>
          {account.canSignOut ? (
            <form action="/auth/logout" method="post">
              <button
                type="submit"
                className="flex min-h-control w-full cursor-pointer items-center rounded-sm px-3 text-left text-small text-ink hover:bg-fill-hover"
              >
                {t.shell.signOut}
              </button>
            </form>
          ) : (
            // Demo mode: no one to sign out, but the sign-in page can still be seen.
            <Link
              href="/login"
              onClick={onNavigate}
              className="flex min-h-control items-center justify-between rounded-md px-3 text-small text-ink no-underline hover:bg-fill-hover"
            >
              {t.shell.signIn}
              <span className="rounded-xs bg-fill-active px-2 py-0.5 text-caption text-ink-soft">{t.shell.demo}</span>
            </Link>
          )}
        </li>
      </ul>
    </>
  );
}

// The account block at the bottom of the side panel. "popover" opens upwards on
// desktop; "inline" expands in place inside the mobile menu.
export function AccountMenu({ account, variant, compact = false }: { account: Account; variant: "popover" | "inline"; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const menuId = `account-menu-${variant}`;
  const t = useT();

  useEffect(() => setOpen(false), [pathname]);

  useDismiss(ref, open, () => setOpen(false));

  return (
    <div ref={ref} className={`relative ${compact ? "" : "border-t border-line pt-3.5"}`}>
      {open && (
        <div
          id={menuId}
          className={
            variant === "inline"
              ? "mb-3 rounded-xl bg-surface-100 p-2 shadow-ring-1"
              : compact
                ? // A narrow panel can't hold the menu, so it opens to the side.
                  "absolute bottom-0 left-full z-40 ml-3 w-[260px] rounded-xl bg-surface-200 p-2 shadow-overlay"
                : "absolute bottom-full left-0 right-0 mb-2 rounded-xl bg-surface-200 p-2 shadow-overlay"
          }
        >
          <MenuItems account={account} onNavigate={() => setOpen(false)} />
        </div>
      )}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
        title={compact ? t.shell.accountMenuTitle(account.orgName) : undefined}
        className={`flex min-h-control w-full cursor-pointer items-center gap-2.5 rounded-md px-2 py-1 text-left hover:bg-fill-hover ${compact ? "justify-center" : ""}`}
      >
        <span className="flex h-8 w-8 flex-none items-center justify-center rounded-pill bg-surface-300 text-caption font-medium text-ink">
          {initials(account.name)}
        </span>
        <span className={`min-w-0 flex-1 flex-col ${compact ? "hidden" : "flex"}`}>
          <span className="truncate text-meta font-semibold">{account.name}</span>
          <span className="truncate text-caption text-ink-muted">
            {account.role === "admin" ? t.shell.aiLead : t.shell.viewer}
          </span>
        </span>
        <ChevronDown open={open} className={compact ? "hidden" : ""} />
        <span className="sr-only">{t.shell.accountMenu}</span>
      </button>
    </div>
  );
}
