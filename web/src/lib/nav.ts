import { useCases } from "./demo-data";
import type { Messages } from "./i18n/messages";

// The app's navigation in one place. The side panel, the mobile bar and the breadcrumbs
// all read from here, so a page is named the same everywhere. Labels are keys into the
// dictionary (t.nav), so the menu speaks the reader's language.

export type NavIcon = "overview" | "mapping" | "ideas" | "register" | "start" | "connections" | "settings";

export type NavKey = "overview" | "mapping" | "ideas" | "register" | "start" | "connections" | "settings";

export type NavItem = { href: string; key: NavKey; icon: NavIcon };

export const NAV_SECTIONS: { label: "setUp" | null; adminOnly?: boolean; items: NavItem[] }[] = [
  {
    label: null,
    items: [
      { href: "/", key: "overview", icon: "overview" },
      { href: "/mapping", key: "mapping", icon: "mapping" },
      { href: "/ideas", key: "ideas", icon: "ideas" },
      { href: "/register", key: "register", icon: "register" },
    ],
  },
  {
    label: "setUp",
    adminOnly: true,
    items: [
      { href: "/start", key: "start", icon: "start" },
      { href: "/connections", key: "connections", icon: "connections" },
    ],
  },
];

const ADMIN_ONLY_ITEMS = new Set(["/mapping"]);

/** What a role sees in the menu. The pages themselves check the role too. */
export const navFor = (role: "admin" | "viewer") =>
  NAV_SECTIONS.filter((s) => !s.adminOnly || role === "admin").map((s) => ({
    ...s,
    items: s.items.filter((i) => role === "admin" || !ADMIN_ONLY_ITEMS.has(i.href)),
  }));

export const SETTINGS_ITEM: NavItem = { href: "/settings", key: "settings", icon: "settings" };

const ALL_ITEMS = [...NAV_SECTIONS.flatMap((s) => s.items), SETTINGS_ITEM];

export const isActive = (href: string, pathname: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

export const currentItem = (pathname: string) => ALL_ITEMS.find((item) => isActive(item.href, pathname)) ?? null;

// Sources Bacon can read from. "live" means the connector exists in code.
export type Source = { id: string; name: string; kind: "Accounting" | "Logins"; live: boolean; finds: string };

export const SOURCES: Source[] = [
  { id: "entra", name: "Microsoft Entra", kind: "Logins", live: true, finds: "AI apps people sign in to, and your departments" },
  { id: "google", name: "Google Workspace", kind: "Logins", live: false, finds: "Third-party apps with access to Google accounts" },
  { id: "economic", name: "e-conomic", kind: "Accounting", live: false, finds: "What you pay for AI, and where you pay twice" },
  { id: "dinero", name: "Dinero", kind: "Accounting", live: false, finds: "What you pay for AI, and where you pay twice" },
  { id: "uniconta", name: "Uniconta", kind: "Accounting", live: false, finds: "What you pay for AI, and where you pay twice" },
];

export type Crumb = { label: string; href: string };

/** Breadcrumbs for pages below a menu item, e.g. Connections › Microsoft Entra. Empty for top-level pages. */
export function breadcrumbs(pathname: string, nav: Messages["nav"]): Crumb[] {
  const item = currentItem(pathname);
  if (!item || pathname === item.href) return [];
  const rest = pathname.slice(item.href.length + 1).split("/")[0];
  // Names for detail pages. Reads test data for now; moves to the data layer with Supabase.
  const label =
    item.href === "/connections"
      ? (SOURCES.find((s) => s.id === rest)?.name ?? rest)
      : item.href === "/ideas"
        ? (useCases.find((u) => u.id === rest)?.title ?? nav.useCase)
        : item.href === "/mapping" && rest === "challenges"
          ? nav.baseline
          : rest;
  return [
    { label: nav[item.key], href: item.href },
    { label, href: pathname },
  ];
}
