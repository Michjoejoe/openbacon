"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { consentAction } from "@/app/(app)/programmes/actions";
import { useT } from "@/lib/i18n/client";
import type { Consent } from "@/lib/programmes/types";
import { AgentNote, Button } from "../ui";

// A company in someone's cluster decides whether the owner may follow its programme data.
export function ConsentCard({ programmeId, programme, consent }: { programmeId: string; programme: string; consent: Consent }) {
  const t = useT().programmes.consent;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const decide = (give: boolean) =>
    start(async () => {
      const result = await consentAction(programmeId, give);
      if (!result.ok) setError(result.message ?? null);
      else router.refresh();
    });

  return (
    <AgentNote
      actions={
        consent === "given" ? (
          <Button variant="secondary" disabled={pending} onClick={() => decide(false)}>
            {t.withdraw}
          </Button>
        ) : (
          <Button disabled={pending} onClick={() => decide(true)}>
            {t.give}
          </Button>
        )
      }
    >
      <p className="font-medium text-ink-strong">{t.title(programme)}</p>
      <p className="mt-1">{consent === "given" ? t.given : consent === "withdrawn" ? t.withdrawn : t.text}</p>
      {error && (
        <p role="alert" className="mt-1 text-signal-danger">
          {error}
        </p>
      )}
    </AgentNote>
  );
}
