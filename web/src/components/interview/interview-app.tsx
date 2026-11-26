"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { copyFor, type InterviewCopy } from "@/lib/interview/copy";
import { localise } from "@/lib/interview/defaults";
import type { InterviewConfig, InterviewLanguage } from "@/lib/interview/types";
import { answerLink } from "@/lib/mapping/my-answer";
import { CopyButton } from "../copy-button";
import { useStartPlan } from "@/lib/start-plan";
import { Mascot, Wordmark } from "../brand";
import { AiDisclosure } from "./ai-disclosure";
import { Button } from "../ui";
import { Check } from "./icons";
import { InterviewChat } from "./interview-chat";
import { InterviewSummary } from "./interview-summary";
import { useInterviewSession } from "./use-interview-session";

const PREVIEW_KEY = "bacon.interviewPreview";
const LANGUAGE_CODES: Record<string, InterviewLanguage> = { Danish: "da", Swedish: "sv", Norwegian: "no", Finnish: "fi", English: "en" };

/** The AI lead's latest setup when they try the interview themselves, else the defaults. */
function usePreviewConfig(preview: boolean, defaults: InterviewConfig): InterviewConfig {
  const plan = useStartPlan();
  const [draft, setDraft] = useState<Partial<InterviewConfig> | null>(null);

  useEffect(() => {
    if (!preview) return;
    try {
      const raw = window.localStorage.getItem(PREVIEW_KEY);
      if (raw) setDraft(JSON.parse(raw));
    } catch {
      // Blocked storage: fall back to the saved setup or the defaults.
    }
  }, [preview]);

  if (!preview) return defaults;
  // The saved setup is for AI use cases; another purpose previews with its own themes.
  const setup = defaults.purpose && defaults.purpose !== "ai_use_cases" ? {} : (draft ?? plan.interview ?? {});
  return {
    ...defaults,
    ...setup,
    orgName: plan.company?.name ?? defaults.orgName,
    language: LANGUAGE_CODES[plan.company?.language ?? ""] ?? defaults.language,
  } as InterviewConfig;
}

export function InterviewApp({
  token,
  team: linkedTeam,
  teams,
  deadline,
  preview,
  voiceEnabled,
  defaults,
  suggestions = [],
}: {
  suggestions?: string[];
  token: string;
  team: string | null;
  teams: string[];
  deadline: string;
  preview: boolean;
  voiceEnabled: boolean;
  defaults: InterviewConfig;
}) {
  const raw = usePreviewConfig(preview, defaults);
  // Bacon's own suggested texts are shown in the employee's language.
  const config: InterviewConfig = {
    ...raw,
    intro: localise(raw.language, raw.intro),
    questions: raw.questions.map((q) => localise(raw.language, q)),
  };
  const c = copyFor(config.language, config.purpose);

  const {
    stage,
    setStage,
    lines,
    tasks,
    setTasks,
    tools,
    setTools,
    busy,
    failedText,
    finished,
    usedExample,
    choices,
    team,
    setTeam,
    saving,
    saveFailed,
    editKey,
    volunteer,
    setVolunteer,
    start,
    send,
    submit,
    deleteAll,
  } = useInterviewSession({ token, linkedTeam, config });

  return (
    <div className={`flex flex-col bg-surface-000 ${stage === "chat" ? "h-[100dvh]" : "dots-md min-h-[100dvh] md:bg-surface-100"}`}>
      <header className="flex flex-none items-center justify-between gap-3 border-b border-line bg-surface-100 px-4 py-3 md:px-8">
        <div className="flex min-w-0 items-center gap-2">
          <Wordmark className="flex-none whitespace-nowrap text-[22px]" />
          {preview && (
            // Only the AI lead sees this: a way back to the app from their own test interview.
            <a
              href="/start#interviews"
              className="inline-flex min-h-[36px] items-center gap-1 truncate rounded-pill px-2 text-meta font-medium text-ink-muted no-underline hover:bg-fill-hover hover:text-ink"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 6l-6 6 6 6" />
              </svg>
              Start plan
            </a>
          )}
        </div>
        <div className="flex items-center gap-2">
          {(preview || usedExample) && (
            <span title={usedExample ? c.example : undefined} className="truncate rounded-pill bg-surface-200 px-3 py-1 text-caption font-medium">
              {usedExample ? c.exampleShort : "Preview"}
            </span>
          )}
        </div>
      </header>

      {stage === "consent" && <Consent c={c} config={config} onStart={start} />}
      {/* A scripted conversation must never pass for Bacon listening. */}
      {stage === "chat" && usedExample && (
        <p role="note" className="flex-none border-b border-line bg-surface-100 px-4 py-2 text-center text-meta text-ink-muted md:px-8">
          {c.exampleNote}
        </p>
      )}
      {stage === "chat" && (
        <InterviewChat
          c={c}
          token={token}
          voiceEnabled={voiceEnabled}
          language={config.language}
          lines={lines}
          tasks={tasks}
          busy={busy}
          finished={finished}
          failedText={failedText}
          suggestions={suggestions}
          choices={choices}
          onTasksChange={setTasks}
          tools={tools}
          onToolsChange={setTools}
          onSend={send}
          onBack={() => setStage("consent")}
          onReview={() => setStage("summary")}
        />
      )}
      {stage === "summary" && (
        <InterviewSummary
          c={c}
          tasks={tasks}
          lines={lines}
          onChange={setTasks}
          onBack={() => setStage("chat")}
          onSubmit={submit}
          onDelete={deleteAll}
          volunteer={preview ? null : volunteer}
          onVolunteer={setVolunteer}
          team={team}
          teams={teams}
          onTeam={setTeam}
          saving={saving}
          saveFailed={saveFailed}
          tools={tools}
          onToolsChange={setTools}
        />
      )}
      {stage === "done" && (
        <Final mood="hurra" title={c.doneTitle} lead={c.doneLead} note={preview ? c.capture.previewDone : null}>
          {!preview && (
            <div className="flex flex-col items-center gap-2">
              <p className="text-body">{c.capture.editUntil(new Date(`${deadline}T12:00:00Z`).toLocaleDateString(c.capture.dateLocale, { day: "numeric", month: "long", timeZone: "UTC" }))}</p>
              <Link href={`/i/${token}`} className="inline-flex min-h-control items-center text-body font-semibold underline">
                {c.capture.editAnswer}
              </Link>
              {/* The key lives in this browser. The link is the way back from another phone or browser. */}
              {editKey && (
                <div className="mt-4 flex w-full flex-col items-center gap-2 rounded-xl border border-line bg-surface-100 p-5">
                  <p className="text-body">{c.capture.yourLink}</p>
                  <CopyButton text={answerLink(token, editKey)} label={c.capture.copyLink} copiedLabel={c.capture.copied} failedLabel={c.capture.copyFailed} />
                  <p className="text-meta text-ink-muted">{c.capture.lostLink}</p>
                </div>
              )}
            </div>
          )}
        </Final>
      )}
      {stage === "deleted" && <Final mood="venter" title={c.deletedTitle} lead={c.deletedLead} note={null} />}
    </div>
  );
}

/* Consent ------------------------------------------------------------------- */

function Consent({ c, config, onStart }: { c: InterviewCopy; config: InterviewConfig; onStart: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-6 px-4 py-8 md:my-10 md:flex-none md:rounded-3xl md:bg-surface-000 md:px-10 md:py-10 md:shadow-ring-1">
      <AiDisclosure>{c.disclosure}</AiDisclosure>
      <div className="flex flex-col gap-3">
        <h1 className="text-[30px] font-light leading-[1.15] tracking-[-0.02em] text-ink-strong md:text-[36px]">{c.consentTitle}</h1>
        <p className="text-body leading-normal text-ink-muted">{c.consentLead(config.minutes)}</p>
        {config.intro.trim() && (
          <p className="rounded-2xl bg-surface-100 p-4 text-body leading-snug shadow-ring-1">
            <b className="mb-1 block text-meta text-ink-muted">{c.from(config.orgName)}</b>
            {config.intro}
          </p>
        )}
      </div>
      <ul className="flex flex-col gap-2">
        {c.consentPoints.map((p) => (
          <li key={p} className="flex items-start gap-3 text-body">
            <span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-pill bg-fill-active" aria-hidden="true">
              <Check />
            </span>
            {p}
          </li>
        ))}
      </ul>
      <Button onClick={onStart} size="lg" className="mt-2 w-full sm:w-auto sm:self-start sm:px-8">
        {c.start}
      </Button>
    </main>
  );
}

/* Done ---------------------------------------------------------------------- */

function Final({ mood, title, lead, note, children }: { mood: "hurra" | "venter"; title: string; lead: string; note: string | null; children?: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <Mascot scene={mood === "hurra" ? "scenes/scene-6-hammock" : "scenes/scene-5-coffee"} width={170} />
      <h1 className="text-[30px] font-light leading-[1.15] tracking-[-0.02em] text-ink-strong md:text-[36px]">{title}</h1>
      <p className="text-body leading-normal text-ink-muted">{lead}</p>
      {note && <p className="rounded-pill bg-fill-active px-4 py-2 text-meta font-medium">{note}</p>}
      {children}
    </main>
  );
}
