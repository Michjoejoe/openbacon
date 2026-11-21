"use client";

import { useActionState } from "react";
import { createOrganization, requestToJoin, type OrgState } from "@/app/onboarding/actions";
import { useT } from "@/lib/i18n/client";
import { Mascot } from "./brand";
import { Button } from "./ui";

export type OrgChoice = {
  name: string;
  email: string;
  // The organisation that owns the person's work domain, if any.
  suggested: { id: string; name: string } | null;
  // Ids of organisations the person already asked to join.
  pending: string[];
  // A starting point for the company name, from the email domain.
  defaultName: string;
  // Consumer mail can't claim a domain.
  domain: string | null;
};

const idle: OrgState = { status: "idle" };

// The first screen after the first sign-in: join the company's organisation, or create it.
export function OrgChooser({ choice }: { choice: OrgChoice }) {
  const t = useT().onboarding.org;
  const [state, create, pending] = useActionState(createOrganization, idle);
  const waiting = choice.suggested && choice.pending.includes(choice.suggested.id);

  return (
    <main id="content" className="mx-auto flex min-h-screen w-full max-w-[560px] flex-col justify-center gap-6 px-4 py-10">
      <div className="flex flex-col gap-3">
        <Mascot scene={waiting ? "scenes/scene-4-laptop" : "mascot/hero-pig-amber-shades"} width={waiting ? 120 : 84} />
        <h1 className="text-page-title text-ink-strong">
          {waiting ? t.waiting : t.welcome(choice.name.split(" ")[0])}
        </h1>
        <p className="text-body leading-normal text-muted">
          {waiting ? t.askedAdmins(choice.suggested!.name) : t.signedInAs(choice.email)}
        </p>
      </div>

      {choice.suggested && !waiting && (
        <section aria-labelledby="join-title" className="flex flex-col gap-4 rounded-xl border border-line bg-surface-100 p-6">
          <h2 id="join-title" className="text-xl font-semibold">
            {t.join(choice.suggested.name)}
          </h2>
          <p className="text-small leading-snug">{t.alreadyUses(choice.suggested.name, choice.domain ?? "")}</p>
          <form action={requestToJoin}>
            <input type="hidden" name="org" value={choice.suggested.id} />
            <Button type="submit">{t.askToJoin}</Button>
          </form>
        </section>
      )}

      <section aria-labelledby="create-title" className="flex flex-col gap-4 rounded-xl border border-line bg-surface-100 p-6">
        <h2 id="create-title" className="text-xl font-semibold">
          {choice.suggested ? t.orNew : t.setUp}
        </h2>
        <form action={create} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-2">
            <label htmlFor="org-name" className="text-small font-medium">
              {t.companyName}
            </label>
            <input
              id="org-name"
              name="name"
              required
              autoComplete="organization"
              defaultValue={choice.suggested ? "" : choice.defaultName}
              aria-invalid={state.status === "error"}
              aria-describedby={state.status === "error" ? "org-error" : undefined}
              className="h-12 w-full rounded-md border border-line-strong bg-surface-100 px-4 text-body text-ink outline-none focus:border-ink"
            />
            {state.status === "error" && (
              <p id="org-error" role="alert" className="text-meta">
                {state.message}
              </p>
            )}
          </div>
          {choice.domain && !choice.suggested && (
            <label className="flex min-h-control items-start gap-3 text-small leading-snug">
              <input type="checkbox" name="claim" defaultChecked className="mt-0.5 h-5 w-5 flex-none accent-ink" />
              <span>{t.suggest(choice.domain)}</span>
            </label>
          )}
          <Button type="submit" variant={choice.suggested ? "secondary" : "primary"} disabled={pending} className="self-start">
            {pending ? t.creating : t.create}
          </Button>
        </form>
      </section>

      <form action="/auth/logout" method="post" className="self-center">
        <button type="submit" className="min-h-control rounded-pill px-4 text-small font-medium text-muted hover:text-ink">
          {t.wrongAccount}
        </button>
      </form>
    </main>
  );
}
