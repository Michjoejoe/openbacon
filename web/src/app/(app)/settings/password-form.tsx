"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui";
import { useT } from "@/lib/i18n/client";
import { setPassword, type SaveState } from "./actions";

const idle: SaveState = { status: "idle" };

export function PasswordForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState(setPassword, idle);
  const s = useT().settings;
  const t = s.password;
  return (
    <form action={action} className="flex max-w-md flex-col gap-2 border-t border-line pt-4">
      {/* Lets a password manager save the password under the right account. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <label htmlFor="new-password" className="text-small font-medium">
        {t.label}
      </label>
      <input
        id="new-password"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={12}
        required
        aria-describedby="new-password-help"
        className="h-12 w-full rounded-md border border-line-strong bg-surface-100 px-4 text-body text-ink outline-none focus:border-ink"
      />
      <p id="new-password-help" className="text-meta text-ink-muted">
        {t.help}
      </p>
      {state.status !== "idle" && (
        <p role={state.status === "error" ? "alert" : "status"} className={`rounded-lg px-4 py-3 text-small ${state.status === "saved" ? "bg-surface-200 text-ink-soft" : "bg-signal-danger-bg text-signal-danger"}`}>
          {state.status === "saved" ? t.saved : state.message}
        </p>
      )}
      <Button type="submit" variant="secondary" disabled={pending} className="self-start">
        {pending ? s.saving : t.save}
      </Button>
    </form>
  );
}
