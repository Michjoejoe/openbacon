import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Wordmark } from "@/components/brand";
import { Button } from "@/components/ui";
import { getSession } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { acceptInvite } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).auth.invite.metaTitle };
}

// Where an invite link lands. The middleware has already made the person sign in.
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const session = await getSession();
  if (session.mode === "demo") redirect("/");

  const supabase = await createClient();
  const { data } = (await supabase?.rpc("invite_info", { p_token: token })) ?? { data: null };
  const invite = data as { orgName: string; role: "admin" | "viewer"; refused?: "email" | "owner" | null; for?: string | null } | null;
  const t = (await getT()).auth.invite;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[520px] flex-col gap-5 px-4 py-10">
      <Wordmark className="text-2xl" />
      {invite?.refused === "email" ? (
        <>
          <h1 className="text-page-title font-semibold leading-tight">{t.otherTitle}</h1>
          <p className="text-body text-ink-muted">{t.otherBody(invite.for ?? "")}</p>
          <form action="/auth/logout" method="post">
            <input type="hidden" name="next" value={`/invite/${token}`} />
            <Button type="submit">{t.switchAccount}</Button>
          </form>
        </>
      ) : invite?.refused === "owner" ? (
        <>
          <h1 className="text-page-title font-semibold leading-tight">{t.ownerTitle}</h1>
          <p className="text-body text-ink-muted">{t.ownerBody}</p>
        </>
      ) : invite ? (
        <>
          <h1 className="text-page-title font-semibold leading-tight">{t.join(invite.orgName)}</h1>
          <p className="text-body text-ink-muted">{invite.role === "admin" ? t.asAdmin : t.asViewer}</p>
          <form action={acceptInvite}>
            <input type="hidden" name="token" value={token} />
            <Button type="submit">{t.join(invite.orgName)}</Button>
          </form>
        </>
      ) : (
        <>
          <h1 className="text-page-title font-semibold leading-tight">{t.brokenTitle}</h1>
          <p className="text-body text-ink-muted">{t.brokenBody}</p>
        </>
      )}
    </main>
  );
}
