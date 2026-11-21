import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ui";
import { authEnabled, ssoEnabled } from "@/lib/auth/config";
import { safeNext } from "@/lib/auth/routes";
import { getSession } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";
import { EmailSignIn, ProviderButtons } from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).auth.metaTitle };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; signed_out?: string }> }) {
  const params = await searchParams;
  const next = safeNext(params.next);

  const session = await getSession();
  if (session.mode === "signed-in") redirect(next);

  const enabled = authEnabled();
  const t = (await getT()).auth.login;
  const error = params.error ? (t.errors[params.error] ?? t.errors.callback) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-page-title text-ink-strong">{t.title}</h1>
        <p className="text-body leading-normal text-ink-muted">{params.signed_out ? t.signedOut : t.lead}</p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-signal-danger-bg px-4 py-3 text-small text-signal-danger">
          {error}
        </p>
      )}

      {!enabled && (
        <section aria-labelledby="dev-title" className="flex flex-col gap-3 rounded-xl bg-surface-100 p-5 shadow-ring-1">
          <h2 id="dev-title" className="text-body font-semibold">
            {t.demoTitle}
          </h2>
          <p className="text-small leading-snug">
            {t.demoBefore} <code className="font-mono text-meta">web/.env.local</code> {t.demoAfter}
          </p>
          <ButtonLink href={next} className="self-start">
            {t.openDemo}
          </ButtonLink>
        </section>
      )}

      <section aria-label={t.options} className="flex flex-col gap-4">
        <ProviderButtons next={next} disabled={!enabled} />
        <div className="flex items-center gap-3 text-meta text-ink-subtle" aria-hidden="true">
          <span className="h-px flex-1 bg-line" />
          {t.or}
          <span className="h-px flex-1 bg-line" />
        </div>
        <EmailSignIn next={next} disabled={!enabled} sso={ssoEnabled()} />
      </section>
    </div>
  );
}
