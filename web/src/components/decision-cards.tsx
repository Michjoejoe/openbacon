"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n/client";
import { useIsAdmin } from "@/lib/role-context";
import { markDone } from "@/lib/start-plan";
import type { Decision } from "@/lib/types";
import { ModuleTile } from "./module-tile";
import { AgentNote, Badge, Button, Card } from "./ui";

type State = "open" | "done" | "dismissed";

export function DecisionCards({ decisions }: { decisions: Decision[] }) {
  // Local state in step 1. Saved to the decisions table once Supabase is connected.
  const [state, setState] = useState<Record<string, State>>({});
  const isAdmin = useIsAdmin();
  const t = useT();
  const visible = decisions.filter((d) => state[d.id] !== "dismissed");
  const allHandled = decisions.every((d) => state[d.id] === "done" || state[d.id] === "dismissed");

  if (allHandled) {
    return (
      <AgentNote>
        <p className="font-medium text-ink-strong">{t.overview.decisions.weekDone}</p>
        <p className="text-ink-muted">{t.overview.decisions.weekDoneText}</p>
      </AgentNote>
    );
  }

  return (
    <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
      {visible.map((d) => {
        const done = state[d.id] === "done";
        return (
          <Card as="article" key={d.id} className="flex flex-col gap-4 p-[22px]">
            <div className="flex items-center justify-between gap-3">
              <ModuleTile module={d.module} size="lg" />
              <span className="text-meta font-medium tabular-nums text-ink-strong">{d.valueLabel}</span>
            </div>
            <div className="flex flex-1 flex-col gap-1">
              <span className="text-meta text-ink-subtle">{d.tag}</span>
              <h3 className="text-card-title text-ink-strong">{d.title}</h3>
              <p className="text-small text-ink-muted">{d.evidence}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {done ? (
                <Badge>{t.overview.decisions.done}</Badge>
              ) : !isAdmin ? null : (
                <>
                  <Button
                    onClick={() => {
                      setState((s) => ({ ...s, [d.id]: "done" }));
                      markDone("decision");
                    }}
                  >
                    {d.action}
                  </Button>
                  <Button variant="secondary" onClick={() => setState((s) => ({ ...s, [d.id]: "dismissed" }))}>
                    {t.common.later}
                  </Button>
                </>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
