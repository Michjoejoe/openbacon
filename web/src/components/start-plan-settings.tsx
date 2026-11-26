"use client";

import { useT } from "@/lib/i18n/client";
import { planSteps, useStartPlan } from "@/lib/start-plan";
import { Progress } from "./start-plan";
import { ButtonLink } from "./ui";

// Settings › Start plan: how far the set-up is, and the way back to it. The onboarding ends with
// the plan; after that this is where it lives.
export function StartPlanSettings() {
  const plan = useStartPlan();
  const s = useT().settings.startPlan;
  const done = planSteps.filter((step) => plan.done.includes(step.id)).length;
  const complete = done === planSteps.length;

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <p className="text-small text-ink-muted">{complete ? s.complete : s.progress(done, planSteps.length)}</p>
        <Progress done={done} total={planSteps.length} track="bg-fill-active" />
      </div>
      <ButtonLink href="/start" variant="secondary" className="self-start sm:self-auto">
        {complete ? s.edit : s.open}
      </ButtonLink>
    </div>
  );
}
