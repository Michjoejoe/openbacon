import type { Messages } from "@/lib/i18n/messages";
import { programmeSteps, type ProgrammeStep } from "@/lib/programmes/steps";
import type { ProgrammeDetail } from "@/lib/programmes/types";
import { AgentNote, Card } from "../ui";

// Colour is a signal: green is through, purple waits on a person, grey is still to come. The
// words say the same.
const DOT: Record<ProgrammeStep["state"], string> = { done: "var(--viz-value)", current: "var(--viz-decide)", upcoming: "var(--viz-context)" };

/** The staircase: how many companies are through each step, and the one thing to do next. */
export function ProgrammeSteps({ p, t }: { p: ProgrammeDetail; t: Messages["programmes"]["flow"] }) {
  const { steps, completed, target } = programmeSteps(p);
  const current = steps.find((s) => s.state === "current");
  const missing = current ? Math.max(0, current.of - current.done) : 0;
  const next = !current ? t.next.done : current.id === "recruit" || missing === 0 ? (current.id === "recruit" ? t.next.recruit : null) : t.next[current.id](missing);

  return (
    <Card as="section" aria-labelledby="flow-title" className="flex flex-col gap-5 p-5 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="flow-title" className="text-card-title text-ink-strong">
          {t.title}
        </h2>
        <span className="text-small text-ink-muted" title={t.completedHelp}>
          {t.completed(completed, target)}
        </span>
      </div>

      <ol className={`grid gap-3 sm:grid-cols-2 ${steps.length > 3 ? "lg:grid-cols-5" : "lg:grid-cols-3"}`}>
        {steps.map((s) => {
          const share = s.of > 0 ? Math.min(1, s.done / s.of) : 0;
          return (
            <li key={s.id} aria-current={s.state === "current" ? "step" : undefined} className={`flex flex-col gap-2 rounded-xl p-3.5 ${s.state === "current" ? "bg-fill-active shadow-ring-2" : "shadow-ring-1"}`}>
              <span className="flex items-center gap-1.5 text-meta text-ink-muted">
                <span aria-hidden="true" className="h-1.5 w-1.5 flex-none rounded-pill" style={{ background: DOT[s.state] }} />
                {t[s.state]}
              </span>
              <span className={`text-small font-medium ${s.state === "upcoming" ? "text-ink-muted" : "text-ink-strong"}`}>{t.steps[s.id]}</span>
              <span className="text-meta tabular-nums text-ink-muted">{t.stepCount(s.done, s.of)}</span>
              <span aria-hidden="true" className="mt-auto h-1.5 overflow-hidden rounded-pill bg-line">
                <span className="block h-full rounded-pill" style={{ width: `${share * 100}%`, background: "var(--viz-value)" }} />
              </span>
            </li>
          );
        })}
      </ol>

      {next && (
        <AgentNote>
          <p className="text-ink">{next}</p>
        </AgentNote>
      )}
    </Card>
  );
}
