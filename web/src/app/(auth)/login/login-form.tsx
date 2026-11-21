"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui";
import { useT } from "@/lib/i18n/client";
import { sendMagicLink, signInWithPassword, signInWithProvider, signInWithSso, type LoginState } from "./actions";

const idle: LoginState = { status: "idle" };

// Microsoft first: most of our customers run Microsoft 365. It is the one primary action.
export function ProviderButtons({ next, disabled }: { next: string; disabled: boolean }) {
  const t = useT().auth.login;
  return (
    <form action={signInWithProvider} className="flex flex-col gap-3">
      <input type="hidden" name="next" value={next} />
      <Button type="submit" name="provider" value="azure" disabled={disabled} className="w-full">
        <MicrosoftMark />
        {t.microsoft}
      </Button>
      <Button type="submit" name="provider" value="google" variant="secondary" disabled={disabled} className="w-full">
        <GoogleMark />
        {t.google}
      </Button>
    </form>
  );
}

// An email link for people outside the customer's tenant (partners, the DPO), a password for
// those who set one, or company SSO when the organisation has it set up.
export function EmailSignIn({ next, disabled, sso }: { next: string; disabled: boolean; sso: boolean }) {
  const t = useT().auth.login;
  const [mode, setMode] = useState<"link" | "password" | "sso">("link");
  const [linkState, linkAction, linkPending] = useActionState(sendMagicLink, idle);
  const [ssoState, ssoAction, ssoPending] = useActionState(signInWithSso, idle);
  const [passwordState, passwordAction, passwordPending] = useActionState(signInWithPassword, idle);
  const state = mode === "link" ? linkState : mode === "password" ? passwordState : ssoState;
  const pending = mode === "link" ? linkPending : mode === "password" ? passwordPending : ssoPending;

  if (mode === "link" && linkState.status === "sent") {
    return (
      <p role="status" className="rounded-lg bg-surface-100 px-4 py-3 text-small leading-snug shadow-ring-1">
        {t.checkInbox} <b>{linkState.email}</b>. {t.linkWorks}
      </p>
    );
  }

  return (
    <form action={mode === "link" ? linkAction : mode === "password" ? passwordAction : ssoAction} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="next" value={next} />
      <label htmlFor="login-email" className="text-small font-medium">
        {mode === "link" ? t.linkLabel : mode === "password" ? t.email : t.workEmail}
      </label>
      <input
        id="login-email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        disabled={disabled}
        defaultValue={state.email}
        aria-invalid={state.status === "error"}
        aria-describedby={state.status === "error" ? "login-email-error" : undefined}
        placeholder={t.emailPlaceholder}
        className="h-12 w-full rounded-lg border border-line-control bg-surface-200 px-4 text-body text-ink-strong outline-none placeholder:text-placeholder focus:border-ink-strong disabled:opacity-50"
      />
      {mode === "password" && (
        <>
          <label htmlFor="login-password" className="text-small font-medium">
            {t.password}
          </label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            disabled={disabled}
            className="h-12 w-full rounded-lg border border-line-control bg-surface-200 px-4 text-body text-ink-strong outline-none placeholder:text-placeholder focus:border-ink-strong disabled:opacity-50"
          />
        </>
      )}
      {state.status === "error" && (
        <p id="login-email-error" role="alert" className="text-meta text-ink">
          {state.message}
        </p>
      )}
      <Button type="submit" variant="secondary" disabled={disabled || pending} className="w-full">
        {pending ? t.oneMoment : mode === "link" ? t.sendLink : mode === "password" ? t.signIn : t.sso}
      </Button>
      <button
        type="button"
        onClick={() => setMode(mode === "password" ? "link" : "password")}
        className="min-h-control self-center rounded-pill px-4 text-small font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
      >
        {mode === "password" ? t.useLink : t.usePassword}
      </button>
      {sso && (
        <button
          type="button"
          onClick={() => setMode(mode === "link" ? "sso" : "link")}
          className="min-h-control self-center rounded-pill px-4 text-small font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
        >
          {mode === "link" ? t.useSso : t.useLink}
        </button>
      )}
    </form>
  );
}

// Simplified marks in currentColor, so they follow the button's ink and pass contrast.
function MicrosoftMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <rect x="0" y="0" width="7.4" height="7.4" />
      <rect x="8.6" y="0" width="7.4" height="7.4" />
      <rect x="0" y="8.6" width="7.4" height="7.4" />
      <rect x="8.6" y="8.6" width="7.4" height="7.4" />
    </svg>
  );
}

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M21.6 12.23c0-.68-.06-1.36-.18-2.02H12v3.83h5.4a4.6 4.6 0 0 1-2 3.02v2.5h3.23c1.9-1.75 2.97-4.32 2.97-7.33ZM12 22c2.7 0 4.97-.9 6.63-2.43l-3.23-2.5c-.9.6-2.05.95-3.4.95-2.6 0-4.81-1.76-5.6-4.12H3.07v2.58A10 10 0 0 0 12 22Zm-5.6-8.1a6 6 0 0 1 0-3.8V7.52H3.07a10 10 0 0 0 0 8.96l3.33-2.58ZM12 5.98c1.47 0 2.79.5 3.83 1.5l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.93 5.52L6.4 10.1C7.19 7.74 9.4 5.98 12 5.98Z" />
    </svg>
  );
}
