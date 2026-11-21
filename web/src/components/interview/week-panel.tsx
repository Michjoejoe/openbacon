import { useState } from "react";
import type { InterviewCopy } from "@/lib/interview/copy";
import type { ChallengeKind } from "@/lib/interview/purposes";
import type { WeekTask } from "@/lib/interview/types";
import { formatHours, savedHours, totalHours } from "@/lib/interview/week-map";
import { ChevronDown } from "../ui";
import { HoursStepper } from "./hours-stepper";
import { Pencil } from "./icons";
import { removeTask, replaceTask, weekUnit, withHours } from "./task-edits";

// Same meaning colours as everywhere: a task is information (blue), a process is friction
// (amber), coordination needs people to agree (purple).
const KIND_DOT: Record<ChallengeKind, string> = { task: "var(--viz-info)", process: "var(--viz-spend)", coordination: "var(--viz-decide)" };

type WeekProps = { c: InterviewCopy; tasks: WeekTask[]; onChange: (tasks: WeekTask[]) => void };

export function TaskCard({ c, task, compact = false, onChange, onRemove }: { c: InterviewCopy; task: WeekTask; compact?: boolean; onChange?: (task: WeekTask) => void; onRemove?: () => void }) {
  const [editing, setEditing] = useState(false);
  const hours = task.minutesPerWeek / 60;
  const setHours = (h: number) => onChange?.(withHours(task, h));

  if (editing && onChange) {
    return (
      <li className={`flex flex-col gap-2.5 rounded-xl bg-surface-000 p-3.5 shadow-ring-1 ${compact ? "w-[260px] flex-none" : ""}`}>
        <label className="flex flex-col gap-1 text-caption font-medium text-ink-muted">
          {c.titleLabel}
          <input
            value={task.title}
            maxLength={80}
            onChange={(e) => onChange({ ...task, title: e.target.value })}
            className="h-10 rounded-lg border border-line-control bg-surface-000 px-2.5 text-body font-semibold text-ink outline-none focus:border-ink"
          />
        </label>
        <div className="flex items-center justify-between gap-2">
          <span className="text-caption font-medium text-ink-muted">{c.hoursLabel}</span>
          <HoursStepper hours={hours} label={c.hoursLabel} onChange={setHours} />
        </div>
        <div className="flex items-center justify-between gap-2">
          {onRemove ? (
            <button type="button" onClick={onRemove} className="min-h-control cursor-pointer px-1 text-meta font-medium underline lg:min-h-8">
              {c.remove}
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => {
              if (!task.title.trim()) return;
              setEditing(false);
            }}
            className="flex h-11 cursor-pointer items-center rounded-md bg-primary px-3.5 text-small font-semibold text-primary-ink lg:h-9"
          >
            {c.doneEditing}
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className={`bacon-pop flex flex-col gap-2 rounded-xl bg-surface-000 p-3.5 shadow-ring-1 ${compact ? "w-[220px] flex-none" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-body font-semibold leading-tight tracking-[-0.01em]">{task.title}</span>
        <span className="flex flex-none items-center gap-1">
          <span className="rounded-pill bg-fill-active px-2 py-0.5 text-caption font-semibold">
            {formatHours(hours)} {c.perWeek}
          </span>
          {onChange && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              aria-label={`${c.edit}: ${task.title}`}
              title={c.edit}
              className="-my-2 -mr-2 flex h-11 w-11 cursor-pointer items-center justify-center rounded-md text-ink hover:bg-fill-hover lg:h-8 lg:w-8"
            >
              <Pencil />
            </button>
          )}
        </span>
      </div>
      {/* A challenge shows its kind as a dot badge and the teams it involves. */}
      {task.kind && (
        <span className="flex flex-wrap items-center gap-1.5 text-caption text-ink-muted">
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-fill-active px-2 py-0.5 font-medium text-ink-soft">
            <span className="h-1.5 w-1.5 rounded-pill" style={{ background: KIND_DOT[task.kind] }} aria-hidden="true" />
            {c.kinds[task.kind]}
          </span>
          {task.otherTeams?.length ? <span>{c.involves(task.otherTeams.join(", "))}</span> : null}
        </span>
      )}
      {task.aiIdea && (
        <span className="rounded-lg bg-fill-active px-2.5 py-1.5 text-caption leading-snug text-ink-soft">
          <b>{c.aiCould(formatHours(task.aiIdea.hoursSavedPerWeek))}.</b> {task.aiIdea.text}
        </span>
      )}
    </li>
  );
}

// The same editable cards in the desktop panel and the phone strip.
function TaskCards({ c, tasks, onChange, compact }: WeekProps & { compact?: boolean }) {
  return tasks.map((t) => (
    <TaskCard key={t.id} c={c} task={t} compact={compact} onChange={(next) => onChange(replaceTask(tasks, next))} onRemove={() => onChange(removeTask(tasks, t.id))} />
  ));
}

export function WeekPanel({ c, tasks, onChange }: WeekProps) {
  return (
    // Green: the use cases taking shape are the good news. Cards inside stay white.
    <div className="flex h-full min-h-0 flex-col gap-3 rounded-2xl bg-tint-docs p-4 shadow-ring-1">
      <div className="flex items-center justify-between gap-3 px-1">
        <h2 className="flex items-center gap-2.5 text-card-title text-ink-strong">
          <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-000 text-accent-docs shadow-ring-1">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3zM9.5 9.5c.8-1 1.7-1 2.5 0s1.7 1 2.5 0" />
            </svg>
          </span>
          {c.yourWeek}
        </h2>
        {tasks.length > 0 && <span className="text-meta font-medium">≈ {formatHours(totalHours(tasks))} {c.perWeek}</span>}
      </div>
      {tasks.length === 0 ? (
        <div className="flex flex-col gap-3 px-2 pb-2">
          <div className="flex flex-col gap-1">
            <p className="text-body font-semibold leading-snug text-ink-strong">{c.weekIntro}</p>
            <p className="text-small leading-snug text-ink-soft">{c.weekHow}</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-caption font-medium text-ink-soft">{c.exampleLabel}</span>
            <div className="flex flex-col gap-2 rounded-xl border border-dashed border-line-control bg-surface-000 p-3.5">
              <div className="flex items-start justify-between gap-3">
                <span className="text-body font-semibold leading-tight">{c.exampleTitle}</span>
                <span className="flex-none text-caption font-semibold">
                  {c.exampleHours} {c.perWeek}
                </span>
              </div>
              <span className="text-meta leading-snug">{c.exampleIdea}</span>
            </div>
          </div>
        </div>
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
          <TaskCards c={c} tasks={tasks} onChange={onChange} />
        </ul>
      )}
      {savedHours(tasks) > 0 && (
        <p className="mt-auto rounded-lg bg-primary px-4 py-3 text-small font-medium text-primary-ink">{c.aiCould(formatHours(savedHours(tasks)))} / {weekUnit(c)}</p>
      )}
    </div>
  );
}

export function WeekStrip({ c, tasks, onChange }: WeekProps) {
  const [open, setOpen] = useState(false);
  if (tasks.length === 0) return null;
  return (
    <div className="border-t border-line bg-tint-docs" aria-label={c.yourWeek}>
      {/* One line on phones, so the conversation keeps the screen. */}
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 px-4 text-meta font-semibold">
        <span>
          {c.yourWeek} · {tasks.length}
        </span>
        <span className="flex items-center gap-2">
          ≈ {formatHours(totalHours(tasks))} {c.perWeek}
          <ChevronDown open={open} />
        </span>
      </button>
      {open && (
        <ul className="flex gap-2 overflow-x-auto px-4 pb-3">
          <TaskCards c={c} tasks={tasks} onChange={onChange} compact />
        </ul>
      )}
    </div>
  );
}
