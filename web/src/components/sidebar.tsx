"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { currentItem, isActive, navFor, SETTINGS_ITEM, type NavIcon, type NavItem } from "@/lib/nav";
import { planSteps, useStartPlan } from "@/lib/start-plan";
import { useT } from "@/lib/i18n/client";
import { AccountMenu, type Account } from "./account-menu";
import { LogoMark } from "./brand";

// Design v2: a 68 px icon rail on the dark shell. Icons are thin lines in the text colour;
// colour stays out of the menu.
const ICON_PATHS: Record<NavIcon, ReactNode> = {
  overview: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </>
  ),
  mapping: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
    </>
  ),
  ideas: <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z" />,
  register: <path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5" />,
  start: <path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" />,
  connections: <path d="M9 7V3M15 7V3M7 7h10v4a5 5 0 0 1-10 0zM12 16v5" />,
  // A cog, so it doesn't read as a sun (shape after Lucide's "settings", ISC licence).
  settings: (
    <>
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
};

function ItemIcon({ icon }: { icon: NavIcon }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICON_PATHS[icon]}
    </svg>
  );
}

/** Small status next to a menu item: start plan progress, number of connected sources. */
function useBadges(mappingBadge?: string): Partial<Record<string, string>> {
  const plan = useStartPlan();
  const t = useT();
  const done = planSteps.filter((s) => plan.done.includes(s.id)).length;
  const connected = plan.sources?.length ?? 0;
  return {
    "/start": done === planSteps.length ? "✓" : `${done}/${planSteps.length}`,
    "/connections": connected ? String(connected) : "",
    "/mapping": mappingBadge ?? (plan.done.includes("interviews") ? "" : t.shell.mappingStart),
  };
}

/** A start plan or mapping that still needs the AI lead shows as a dot on the icon. */
const needsAttention = (href: string, badge?: string) =>
  !!badge && badge !== "✓" && (href === "/start" || href === "/mapping");

function RailLink({ item, badge, iconOnly = false }: { item: NavItem; badge?: string; iconOnly?: boolean }) {
  const active = isActive(item.href, usePathname());
  const t = useT();
  const label = t.nav[item.key];
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      aria-label={iconOnly || badge ? `${label}${badge ? `, ${badge}` : ""}` : undefined}
      title={label}
      className={`relative flex flex-col items-center justify-center gap-[3px] rounded-md text-[10px] font-medium leading-tight tracking-[-0.02em] no-underline ${
        iconOnly ? "h-10 w-10" : "min-h-[46px] w-[62px] py-[7px]"
      } ${active ? "bg-fill-active text-ink-strong" : "text-ink-subtle hover:bg-fill-hover hover:text-ink"}`}
    >
      <ItemIcon icon={item.icon} />
      {!iconOnly && <span className="max-w-full truncate">{label}</span>}
      {needsAttention(item.href, badge) && (
        <span className="absolute right-3 top-1.5 h-2 w-2 rounded-pill bg-accent-cat" aria-hidden="true" />
      )}
    </Link>
  );
}

/** Desktop: the rail. Phones get MobileBar instead. */
export function Sidebar({ account }: { account: Account }) {
  const t = useT();
  const badges = useBadges(account.mappingBadge);
  const sections = navFor(account.role);
  return (
    <aside className="sticky top-0 hidden h-screen w-rail flex-none flex-col items-center gap-0.5 border-r border-line bg-surface-050 px-[3px] py-3.5 lg:flex">
      <Link href="/" aria-label={t.shell.home} title="Bacon" className="mb-3.5 rounded-lg no-underline">
        <LogoMark />
      </Link>
      <nav aria-label={t.shell.mainNav} className="flex flex-1 flex-col items-center">
        {sections.map((section, i) => (
          <ul key={i} className={`flex flex-col items-center gap-0.5 ${i > 0 ? "mt-2 border-t border-line pt-2" : ""}`}>
            {section.items.map((item) => (
              <li key={item.href}>
                <RailLink item={item} badge={badges[item.href]} />
              </li>
            ))}
          </ul>
        ))}
        <div className="mt-auto pb-2.5">
          <RailLink item={SETTINGS_ITEM} iconOnly />
        </div>
      </nav>
      <AccountMenu account={account} variant="popover" compact />
    </aside>
  );
}

function MenuList({ account, onNavigate }: { account: Account; onNavigate: () => void }) {
  const badges = useBadges(account.mappingBadge);
  const pathname = usePathname();
  const t = useT();
  const items = [...navFor(account.role).flatMap((s) => s.items), SETTINGS_ITEM];
  return (
    <ul className="flex flex-col gap-0.5">
      {items.map((item) => {
        const active = isActive(item.href, pathname);
        const badge = badges[item.href];
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-md px-3 text-body no-underline ${
                active ? "bg-fill-active text-ink-strong" : "text-ink hover:bg-fill-hover"
              }`}
            >
              <ItemIcon icon={item.icon} />
              <span className="flex-1">{t.nav[item.key]}</span>
              {badge && <span className="text-meta tabular-nums text-ink-subtle">{badge}</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

// Phones and tablets: a slim dark bar that says where you are, and a menu with the same items.
export function MobileBar({ account }: { account: Account }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const here = currentItem(pathname);
  const t = useT();

  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="sticky top-0 z-20 lg:hidden">
      <div className="flex items-center glass-bar justify-between gap-3 border-b border-line bg-surface-050 px-4 py-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link href="/" aria-label={t.shell.home} className="flex flex-none items-center gap-2 rounded-lg text-ink-strong no-underline">
            <LogoMark size={32} />
            {(!here || here.href === "/") && <strong className="text-body font-semibold">Bacon</strong>}
          </Link>
          {here && here.href !== "/" && (
            <>
              <span aria-hidden="true" className="text-ink-subtle">
                /
              </span>
              <span className="truncate text-body font-medium text-ink-strong">{t.nav[here.key]}</span>
            </>
          )}
        </div>
        <button
          type="button"
          aria-label={open ? t.shell.closeMenu : t.shell.openMenu}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((o) => !o)}
          className="flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-pill text-ink-strong shadow-ring-2 hover:bg-fill-hover"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>
      {open && (
        <div id="mobile-menu" className="flex max-h-[calc(100dvh-61px)] flex-col gap-4 overflow-y-auto border-b border-line bg-surface-050 px-4 pb-5 pt-4 shadow-overlay">
          <nav aria-label={t.shell.mainNav}>
            <MenuList account={account} onNavigate={() => setOpen(false)} />
          </nav>
          <AccountMenu account={account} variant="inline" />
        </div>
      )}
    </div>
  );
}
