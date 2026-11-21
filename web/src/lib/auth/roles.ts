import type { UiLocale } from "../i18n/locales";
import { messagesFor } from "../i18n/messages";

export type Role = "admin" | "viewer";

/**
 * Whether someone may change their own role. Viewers can't make themselves admin, and the
 * last admin can't step down, because no one could then run the organisation.
 */
export function ownRoleChange(current: Role, next: Role, admins: number, locale: UiLocale): { ok: true } | { ok: false; message: string } {
  if (current === next) return { ok: true };
  const t = messagesFor(locale).settings.errors;
  if (current !== "admin") return { ok: false, message: t.onlyAdmin };
  if (admins < 2) return { ok: false, message: t.lastAdmin };
  return { ok: true };
}
