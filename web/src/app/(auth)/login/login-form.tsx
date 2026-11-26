"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui";
import { useT } from "@/lib/i18n/client";
import { sendMagicLink, signInWithPassword, signInWithProvider, signInWithSso, type LoginState } from "./actions";

const idle: LoginState = { status: "idle" };

// The providers' own sign-in buttons, in their own colours: these are brand assets, so the hex
// values below are the one place where colours are not tokens. Microsoft's dark button
// (#2F2F2F, white text) and Google's light one (white, #747775 border, #1F1F1F text).
const PROVIDER =
  "inline-flex w-full min-h-control items-center justify-center gap-2.5 whitespace-nowrap rounded-pill px-4 text-small font-medium cursor-pointer transition-[filter] hover:brightness-95 disabled:cursor-default disabled:opacity-50 lg:min-h-10";

// Microsoft first: most of our customers run Microsoft 365.
export function ProviderButtons({ next, disabled }: { next: string; disabled: boolean }) {
  const t = useT().auth.login;
  return (
    <form action={signInWithProvider} className="flex flex-col gap-3">
      <input type="hidden" name="next" value={next} />
      <button type="submit" name="provider" value="azure" disabled={disabled} className={`${PROVIDER} bg-[#2F2F2F] text-white hover:brightness-125`}>
        <MicrosoftMark />
        {t.microsoft}
      </button>
      <button type="submit" name="provider" value="google" disabled={disabled} className={`${PROVIDER} border border-[#747775] bg-white text-[#1F1F1F]`}>
        <GoogleMark />
        {t.google}
      </button>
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
        className="h-12 w-full rounded-lg border border-line-control bg-surface-200 px-4 text-body text-ink-strong outline-none placeholder:text-ink-subtle focus:border-ink-strong disabled:opacity-50"
      />
      {mode === "password" && (
        <>
          <label htmlFor="login-password" className="text-small font-medium">
            {t.password}
          </label>
          <PasswordInput disabled={disabled} show={t.showPassword} hide={t.hidePassword} />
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
        className="min-h-control self-center rounded-pill px-4 text-small font-medium text-ink-muted underline-offset-4 hover:text-ink hover:underline"
      >
        {mode === "password" ? t.useLink : t.usePassword}
      </button>
      {sso && (
        <button
          type="button"
          onClick={() => setMode(mode === "link" ? "sso" : "link")}
          className="min-h-control self-center rounded-pill px-4 text-small font-medium text-ink-muted underline-offset-4 hover:text-ink hover:underline"
        >
          {mode === "link" ? t.useSso : t.useLink}
        </button>
      )}
    </form>
  );
}

/** The password with an eye to show what was typed, so a typo is easy to see. */
function PasswordInput({ disabled, show, hide }: { disabled: boolean; show: string; hide: string }) {
  const [visible, setVisible] = useState(false);
  return (
    <span className="relative block">
      <input
        id="login-password"
        name="password"
        type={visible ? "text" : "password"}
        autoComplete="current-password"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        required
        disabled={disabled}
        className="h-12 w-full rounded-lg border border-line-control bg-surface-200 pl-4 pr-12 text-body text-ink-strong outline-none placeholder:text-ink-subtle focus:border-ink-strong disabled:opacity-50"
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? hide : show}
        aria-pressed={visible}
        aria-controls="login-password"
        disabled={disabled}
        className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-pill text-ink-muted hover:bg-fill-hover hover:text-ink-strong disabled:cursor-default disabled:opacity-50"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
          {visible && <path d="M4 4l16 16" />}
        </svg>
      </button>
    </span>
  );
}

// The providers' logos in their brand colours.
function MicrosoftMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="0" y="0" width="7.4" height="7.4" fill="#F25022" />
      <rect x="8.6" y="0" width="7.4" height="7.4" fill="#7FBA00" />
      <rect x="0" y="8.6" width="7.4" height="7.4" fill="#00A4EF" />
      <rect x="8.6" y="8.6" width="7.4" height="7.4" fill="#FFB900" />
    </svg>
  );
}

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M21.6 12.23c0-.68-.06-1.36-.18-2.02H12v3.83h5.4a4.6 4.6 0 0 1-2 3.02v2.5h3.23c1.9-1.75 2.97-4.32 2.97-7.33Z" />
      <path fill="#34A853" d="M12 22c2.7 0 4.97-.9 6.63-2.43l-3.23-2.5c-.9.6-2.05.95-3.4.95-2.6 0-4.81-1.76-5.6-4.12H3.07v2.58A10 10 0 0 0 12 22Z" />
      <path fill="#FBBC05" d="M6.4 13.9a6 6 0 0 1 0-3.8V7.52H3.07a10 10 0 0 0 0 8.96l3.33-2.58Z" />
      <path fill="#EA4335" d="M12 5.98c1.47 0 2.79.5 3.83 1.5l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.93 5.52L6.4 10.1C7.19 7.74 9.4 5.98 12 5.98Z" />
    </svg>
  );
}
