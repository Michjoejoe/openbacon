import { useState } from "react";
import type { InterviewCopy } from "@/lib/interview/copy";
import type { ToolUse, WeekTask } from "@/lib/interview/types";
import { formatHours, savedHours, totalHours } from "@/lib/interview/week-map";
import { Button, EditIcon } from "../ui";
import { HoursStepper } from "./hours-stepper";
import { Bubble } from "./interview-chat";
import { removeTask, replaceTask, withHours } from "./task-edits";
import { ToolList } from "./week-panel";
import type { Line, Volunteer } from "./use-interview-session";

/** Review before send: fix titles and hours, pick a team, optionally volunteer, then submit or delete. */
export function InterviewSummary({
  c,
  tasks,
  lines,
  onChange,
  onBack,
  onSubmit,
  volunteer,
  onVolunteer,
  onDelete,
  team,
  teams,
  onTeam,
  saving,
  saveFailed,
  tools = [],
  onToolsChange,
}: {
  c: InterviewCopy;
  tasks: WeekTask[];
  lines: Line[];
  onChange: (tasks: WeekTask[]) => void;
  onBack: (() => void) | null;
  onSubmit: () => void;
  volunteer: Volunteer | null;
  onVolunteer: (v: Volunteer) => void;
  onDelete: () => void;
  team: string | null;
  teams: string[];
  onTeam: (team: string) => void;
  saving: boolean;
  saveFailed: boolean;
  tools?: ToolUse[];
  onToolsChange?: (tools: ToolUse[]) => void;
}) {
  const [showTranscript, setShowTranscript] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <main className="mx-auto flex w-full max-w-[680px] flex-1 flex-col gap-6 px-4 py-8 md:py-12">
      <div className="flex flex-col gap-3">
        <h1 className="text-[30px] font-light leading-[1.15] tracking-[-0.02em] text-ink-strong md:text-[36px]">{c.summaryTitle}</h1>
        <p className="text-body leading-normal text-ink-muted">{c.summaryLead}</p>
      </div>

      {!team && (
        <section className="flex flex-col gap-2.5">
          <h2 className="text-small font-semibold">{c.capture.pickTeam}</h2>
          <div className="flex flex-wrap gap-2">
            {teams.map((t) => (
              <button key={t} type="button" onClick={() => onTeam(t)} className="min-h-control cursor-pointer rounded-pill border border-line-strong bg-surface-100 px-4 text-body font-medium hover:border-ink">
                {t}
              </button>
            ))}
          </div>
        </section>
      )}

      <ToolList c={c} tools={tools} onChange={onToolsChange} />

      <div className="rounded-lg border border-line bg-surface-050 px-4 py-3 text-body font-semibold">
        {c.totals(formatHours(totalHours(tasks)), formatHours(savedHours(tasks)))}
      </div>

      <ul className="flex flex-col gap-2">
        {tasks.map((t) => (
          <li key={t.id} className="flex flex-col gap-3 rounded-lg border border-line bg-surface-100 p-4">
            <div className="flex items-end gap-2">
              <label className="flex min-w-0 flex-1 flex-col gap-1 text-caption font-medium text-ink-muted">
                {c.taskTitle}
                <span className="relative block">
                  <input
                    value={t.title}
                    maxLength={80}
                    onChange={(e) => onChange(replaceTask(tasks, { ...t, title: e.target.value }))}
                    className="h-11 w-full rounded-md border border-line-strong bg-surface-100 pl-3 pr-10 text-body font-semibold text-ink outline-none focus:border-ink"
                  />
                  <EditIcon />
                </span>
              </label>
              <div className="flex flex-none flex-col gap-1 text-caption font-medium text-ink-muted">
                <span aria-hidden="true">{c.hoursLabel}</span>
                <HoursStepper hours={t.minutesPerWeek / 60} label={c.hoursLabel} onChange={(hours) => onChange(replaceTask(tasks, withHours(t, hours)))} />
              </div>
              <button
                type="button"
                aria-label={`${c.remove}: ${t.title}`}
                onClick={() => onChange(removeTask(tasks, t.id))}
                className="flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-pill text-ink-muted hover:bg-surface-200 hover:text-ink"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            {t.aiIdea && (
              <p className="text-meta leading-snug">
                <b>{c.aiCould(formatHours(t.aiIdea.hoursSavedPerWeek))}.</b> {t.aiIdea.text}
              </p>
            )}
          </li>
        ))}
      </ul>

      {/* Optional, and apart from the answer: a name only next to the use cases they pick. */}
      {volunteer && tasks.length > 0 && (
        <section aria-labelledby="volunteer-title" className="flex flex-col gap-3 rounded-xl border border-line-strong p-5">
          <div className="flex flex-col gap-1">
            <h2 id="volunteer-title" className="text-card-title font-semibold">
              {c.volunteerTitle} <span className="text-meta font-normal text-ink-muted">{c.optional}</span>
            </h2>
            <p className="text-small leading-snug text-ink-muted">{c.volunteerLead}</p>
          </div>
          <input
            value={volunteer.contact}
            maxLength={120}
            autoComplete="name"
            aria-label={c.volunteerPlaceholder}
            placeholder={c.volunteerPlaceholder}
            onChange={(e) => onVolunteer({ ...volunteer, contact: e.target.value })}
            className="h-11 rounded-md border border-line-strong bg-surface-100 px-3 text-body outline-none focus:border-ink"
          />
          {volunteer.contact.trim() && tasks.length > 1 && (
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1 text-meta font-medium">{c.volunteerPick}</legend>
              {tasks.map((t) => {
                const picked = volunteer.titles ?? tasks.map((x) => x.title);
                const on = picked.includes(t.title);
                return (
                  <label key={t.id} className="flex min-h-control cursor-pointer items-center gap-3 text-body">
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => onVolunteer({ ...volunteer, titles: on ? picked.filter((x) => x !== t.title) : [...picked, t.title] })}
                      className="h-5 w-5 accent-ink"
                    />
                    {t.title}
                  </label>
                );
              })}
            </fieldset>
          )}
        </section>
      )}

      <div className="flex flex-col gap-3">
        <button
          type="button"
          aria-expanded={showTranscript}
          onClick={() => setShowTranscript((s) => !s)}
          className="min-h-control cursor-pointer self-start rounded-pill px-4 text-small font-semibold hover:bg-surface-200"
        >
          {showTranscript ? c.hideTranscript : c.showTranscript}
        </button>
        {showTranscript && (
          <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface-100 p-4">
            {lines.map((line, i) => (
              <Bubble key={i} line={line} you={c.you} />
            ))}
          </div>
        )}
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
        <div className="flex flex-wrap gap-1">
          {onBack && (
            <button type="button" onClick={onBack} className="min-h-control cursor-pointer rounded-pill px-4 text-small font-medium hover:bg-surface-200">
              {c.backToChat}
            </button>
          )}
          <button
            type="button"
            onClick={() => (confirmDelete ? onDelete() : setConfirmDelete(true))}
            className="min-h-control cursor-pointer rounded-pill px-4 text-small font-medium text-ink-muted hover:bg-surface-200 hover:text-ink"
          >
            {confirmDelete ? `${c.deleteAll}?` : c.deleteAll}
          </button>
        </div>
        <Button onClick={onSubmit} disabled={saving || !team || tasks.length === 0 || tasks.some((t) => !t.title.trim())} size="lg" className="px-7">
          {saving ? c.capture.sending : c.submit}
        </Button>
      </div>
      {saveFailed && (
        <p role="alert" className="rounded-lg bg-signal-danger-bg px-4 py-3 text-body text-signal-danger">
          {c.capture.sendError}
        </p>
      )}
    </main>
  );
}
