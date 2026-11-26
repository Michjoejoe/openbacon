// The invitation a company's contact gets, ready to merge into a mail. In the programme's
// language, like everything the companies read. Bacon does not send it: whoever runs the programme does.

export function inviteMessage(locale: string, o: { contact: string | null; company: string; programme: string; inviteUrl: string | null; email: string | null; link: string | null }): string {
  const da = locale === "da";
  const hi = o.contact ? (da ? `Hej ${o.contact}` : `Hi ${o.contact}`) : da ? "Hej" : "Hi";
  const lines = da
    ? [
        hi,
        "",
        `${o.company} er med i indsatsen "${o.programme}".`,
        ...(o.inviteUrl ? ["", "1. Opret jeres adgang, og vælg, om vi må følge jeres tal. I ejer selv jeres data og kan sige nej eller trække det tilbage:", o.inviteUrl, ...(o.email ? [`Invitationen er personlig. Log ind med ${o.email}.`] : [])] : []),
        ...(o.link ? ["", `${o.inviteUrl ? "2. " : ""}Her er jeres faste side. Når samtalen er åben, tager den cirka 15 minutter med Bacon, en AI. Her svarer I også på ugens puls:`, o.link] : []),
      ]
    : [
        hi,
        "",
        `${o.company} takes part in the programme "${o.programme}".`,
        ...(o.inviteUrl ? ["", "1. Set up your access and choose whether we may follow your numbers. You own your data and can say no or withdraw:", o.inviteUrl, ...(o.email ? [`The invitation is personal. Sign in with ${o.email}.`] : [])] : []),
        ...(o.link ? ["", `${o.inviteUrl ? "2. " : ""}This is your own page. When the conversation is open it takes about 15 minutes with Bacon, an AI. The weekly pulse is here too:`, o.link] : []),
      ];
  return lines.join("\n");
}

/** Days before an invitation runs out when it counts as running out soon. */
export const SOON_DAYS = 7;
const day = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / 86_400_000;

export type InviteState = "valid" | "soon" | "expired" | "used";

/** Where a company's invitation stands. Null when it isn't known, or the company has answered. */
export function inviteState(x: { consent: string; invite?: { expiresAt: string | null; used: boolean } | null }, now: Date): InviteState | null {
  if (x.consent !== "pending" || !x.invite) return null;
  if (x.invite.used) return "used";
  if (!x.invite.expiresAt) return null;
  if (Date.parse(x.invite.expiresAt) <= now.getTime()) return "expired";
  return day(x.invite.expiresAt) - day(now.toISOString()) <= SOON_DAYS ? "soon" : "valid";
}
