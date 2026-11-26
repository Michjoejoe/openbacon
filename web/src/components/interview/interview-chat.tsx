import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { InterviewCopy } from "@/lib/interview/copy";
import type { InterviewLanguage, ToolUse, WeekTask } from "@/lib/interview/types";
import { SnoutMark } from "../brand";
import { Button } from "../ui";
import type { Line } from "./use-interview-session";
import { MicButton, RecordingBar, useVoice } from "./voice-button";
import { WeekPanel, WeekStrip } from "./week-panel";

export function InterviewChat({
  c,
  token,
  voiceEnabled,
  language,
  lines,
  tasks,
  busy,
  finished,
  failedText,
  suggestions,
  choices,
  onTasksChange,
  tools = [],
  onToolsChange,
  onSend,
  onBack,
  onReview,
}: {
  c: InterviewCopy;
  token: string;
  voiceEnabled: boolean;
  language: InterviewLanguage;
  lines: Line[];
  tasks: WeekTask[];
  busy: boolean;
  finished: boolean;
  failedText: string | null;
  suggestions: string[];
  choices: string[];
  onTasksChange: (tasks: WeekTask[]) => void;
  tools?: ToolUse[];
  onToolsChange?: (tools: ToolUse[]) => void;
  onSend: (text: string) => void;
  onBack: () => void;
  onReview: () => void;
}) {
  const [text, setText] = useState("");
  const logEnd = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  // Stopping the mic sends straight into the chat, as if Enter was pressed, with anything typed first.
  const typed = useRef(text);
  typed.current = text;
  const voice = useVoice({
    token,
    language,
    copy: c,
    enabled: voiceEnabled,
    onText: (words) => {
      const value = [typed.current.trim(), words].filter(Boolean).join(" ");
      setText("");
      onSend(value);
    },
  });
  const talking = voice.status !== "idle";
  // The snout stays with Bacon's latest message, so there is only ever one on screen.
  const lastBacon = lines.reduce((last, line, i) => (line.from === "bacon" ? i : last), -1);

  useEffect(() => {
    logEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [lines.length, busy]);

  useEffect(() => {
    if (!busy && !finished) input.current?.focus();
  }, [busy, finished]);

  function submit(e?: FormEvent) {
    e?.preventDefault();
    const value = text.trim();
    if (!value || busy) return;
    setText("");
    onSend(value);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  return (
    // On desktop two columns share rows, so the answer field and the step buttons line up.
    <div className="mx-auto flex min-h-0 w-full max-w-[1200px] flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[minmax(0,1fr)_auto_auto] lg:gap-x-10 lg:px-8 lg:pb-5 lg:pt-6">
      <section aria-label="Conversation" className="flex min-h-0 flex-1 flex-col lg:contents">
        <div role="log" aria-live="polite" className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-5 lg:col-start-1 lg:row-start-1 lg:px-1 lg:pt-0">
          {lines.map((line, i) => (
            <Bubble key={i} line={line} you={c.you} dancing={!busy && i === lastBacon} />
          ))}
          {busy && (
            <div className="flex flex-col gap-1 self-start">
              <DancingSnout fast />
              <div className="rounded-lg rounded-bl-xs bg-surface-050 px-4 py-3" aria-label={c.thinking}>
                <span className="flex gap-1" aria-hidden="true">
                  {[0, 1, 2].map((d) => (
                    <span key={d} className="h-2 w-2 rounded-pill bg-primary" style={{ animation: `bacon-dot 1.2s ${d * 0.15}s infinite` }} />
                  ))}
                </span>
              </div>
            </div>
          )}
          {failedText && (
            <div role="alert" className="flex flex-wrap items-center gap-3 self-start rounded-lg bg-signal-danger-bg px-4 py-3 text-small text-signal-danger">
              {c.error}
              <button type="button" onClick={() => onSend(failedText)} className="cursor-pointer font-semibold underline underline-offset-2">
                {c.retry}
              </button>
            </div>
          )}
          {/* Bacon's answer options for its latest question: tap instead of type. */}
          {!busy && !finished && !failedText && choices.length > 0 && (
            <div className="flex flex-wrap gap-2 self-stretch" role="group" aria-label={c.choicesLabel}>
              {choices.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onSend(s)}
                  className="min-h-control cursor-pointer rounded-xl border border-line-strong bg-surface-000 px-3.5 py-2 text-left text-body font-medium transition-colors hover:border-line-control hover:bg-fill-hover"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          {/* Someone who doesn't know where to start gets typical tasks from their department. */}
          {!busy && !finished && !failedText && choices.length === 0 && tasks.length === 0 && suggestions.length > 0 && (
            <div className="flex flex-col gap-2.5 self-stretch">
              <p className="text-small font-semibold">{c.suggestionsLead}</p>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onSend(s)}
                    className="flex min-h-control cursor-pointer items-center gap-2.5 rounded-xl border border-line-strong bg-surface-000 py-2 pl-2 pr-3.5 text-left text-body font-medium transition-colors hover:border-line-control hover:bg-fill-hover"
                  >
                    <span aria-hidden="true" className="flex h-7 w-7 flex-none items-center justify-center rounded-xs bg-fill-active text-card-title leading-none">
                      +
                    </span>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div ref={logEnd} />
        </div>

        {/* On phones the week map sits as a strip above the answer field. */}
        <div className="lg:hidden">
          <WeekStrip c={c} tasks={tasks} onChange={onTasksChange} />
        </div>

        <div className="flex-none border-t border-line bg-surface-000 px-4 py-3 lg:contents">
          {finished ? (
            <Button onClick={onReview} size="lg" className="w-full lg:col-start-1 lg:row-start-2 lg:mt-3">
              {c.summaryTitle} →
            </Button>
          ) : (
            <form onSubmit={submit} className="lg:col-start-1 lg:row-start-2 lg:pt-3">
              <div className="flex items-end gap-1.5 rounded-xl border border-line bg-surface-100 p-1.5 focus-within:border-ink">
                {talking ? (
                  <RecordingBar copy={c} status={voice.status} seconds={voice.seconds} onStop={voice.stop} onCancel={voice.cancel} />
                ) : (
                  <>
                    <label htmlFor="answer" className="sr-only">
                      {c.inputLabel}
                    </label>
                    <textarea
                      id="answer"
                      ref={input}
                      rows={1}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      onKeyDown={onKeyDown}
                      placeholder={voice.supported ? c.placeholderVoice : c.placeholder}
                      maxLength={2000}
                      className="max-h-40 min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-[16px] leading-snug outline-none [field-sizing:content]"
                    />
                    {voice.supported && !text.trim() ? (
                      <MicButton label={c.speak} text={c.talk} onClick={voice.start} disabled={busy} />
                    ) : (
                      <>
                        {voice.supported && <MicButton label={c.speak} onClick={voice.start} disabled={busy} />}
                        <button
                          type="submit"
                          aria-label={c.send}
                          disabled={busy || !text.trim()}
                          className="flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-md bg-primary text-primary-ink disabled:cursor-default disabled:opacity-30"
                        >
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M12 19V5M6 11l6-6 6 6" />
                          </svg>
                        </button>
                      </>
                    )}
                  </>
                )}
              </div>
            </form>
          )}
          {!finished && (
            <p role={voice.message ? "alert" : undefined} className="mt-1.5 px-3 text-meta text-ink-muted lg:col-start-1 lg:row-start-3">
              {voice.message ?? (voice.supported ? c.voiceHint : null)}
            </p>
          )}
          {/* On phones the way forward sits under the field; on desktop beside it. */}
          <div className="mt-2 lg:hidden">
            <StepButtons c={c} canFinish={tasks.length > 0} finished={finished} onBack={onBack} onReview={onReview} />
          </div>
        </div>
      </section>

      <aside aria-label={c.yourWeek} className="hidden min-h-0 lg:col-start-2 lg:row-start-1 lg:block">
        <WeekPanel c={c} tasks={tasks} onChange={onTasksChange} tools={tools} onToolsChange={onToolsChange} />
      </aside>
      <div className="hidden pt-3 lg:col-start-2 lg:row-start-2 lg:block">
        <StepButtons c={c} canFinish={tasks.length > 0} finished={finished} onBack={onBack} onReview={onReview} />
      </div>
    </div>
  );
}

function StepButtons({ c, canFinish, finished, onBack, onReview }: { c: InterviewCopy; canFinish: boolean; finished: boolean; onBack: () => void; onReview: () => void }) {
  return (
    <div className="flex items-center gap-2 lg:h-[60px]">
      <Button variant="secondary" onClick={onBack} className="lg:h-[52px]">
        ← {c.capture.back}
      </Button>
      {!finished && (
        <Button onClick={onReview} disabled={!canFinish} title={canFinish ? undefined : c.finishHint} className="flex-1 lg:h-[52px]">
          {c.finishEarly} →
        </Button>
      )}
    </div>
  );
}

function DancingSnout({ fast = false }: { fast?: boolean }) {
  return (
    <span className="flex h-9 w-12 items-end pl-1" aria-hidden="true">
      <SnoutMark size={36} className={`bacon-dance text-ink-strong ${fast ? "bacon-dance-fast" : ""}`} />
    </span>
  );
}

// Also used for the transcript on the summary page.
export function Bubble({ line, you, dancing = false }: { line: Line; you: string; dancing?: boolean }) {
  const mine = line.from === "you";
  return (
    <div className={`flex max-w-[88%] flex-col gap-1 ${mine ? "self-end items-end" : "self-start"}`}>
      {dancing ? <DancingSnout /> : <span className="px-1 text-caption font-medium text-ink-muted">{mine ? you : "Bacon"}</span>}
      <p
        className={`whitespace-pre-line rounded-lg px-4 py-3 text-body leading-relaxed ${
          mine ? "rounded-br-xs bg-primary text-primary-ink" : "rounded-bl-xs bg-surface-050"
        }`}
      >
        {line.text}
      </p>
    </div>
  );
}
