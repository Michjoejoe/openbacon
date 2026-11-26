"use client";

import { useEffect, useRef, useState } from "react";
import { recordingToWav } from "@/lib/interview/audio";
import type { InterviewLanguage } from "@/lib/interview/types";

export type VoiceCopy = {
  speak: string;
  stop: string;
  cancel: string;
  listening: string;
  transcribing: string;
  micBlocked: string;
  notHeard: string;
  voiceFailed: string;
  exampleVoice: string;
};

type Status = "idle" | "recording" | "working";

const MAX_SECONDS = 60;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Records, sends the audio to be written out, and hands back the words. Nothing is kept. */
export function useVoice({ token, language, copy, enabled, onText }: { token: string; language: InterviewLanguage; copy: VoiceCopy; enabled: boolean; onText: (text: string) => void }) {
  const [status, setStatus] = useState<Status>("idle");
  const [seconds, setSeconds] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [supported, setSupported] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const discard = useRef(false);
  // The words arrive seconds after recording started; hand them to the latest callback, so
  // edits made meanwhile (hours, removed cards) aren't overwritten by an old closure.
  const textHandler = useRef(onText);
  useEffect(() => {
    textHandler.current = onText;
  });

  useEffect(() => {
    setSupported(enabled && typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia);
    return () => {
      discard.current = true;
      if (recorder.current?.state === "recording") recorder.current.stop();
    };
  }, [enabled]);

  const stop = () => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  };

  useEffect(() => {
    if (status !== "recording") return;
    if (seconds >= MAX_SECONDS) return stop();
    const timer = setTimeout(() => setSeconds((s) => s + 1), 1000);
    return () => clearTimeout(timer);
  }, [status, seconds]);

  async function finish(recording: Blob) {
    setStatus("working");
    try {
      const wav = await recordingToWav(recording);
      const res = await fetch(`/api/interview/transcribe?token=${encodeURIComponent(token)}&language=${language}`, { method: "POST", headers: { "Content-Type": "audio/wav" }, body: wav });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { text: string; usedExample: boolean };
      if (data.text) textHandler.current(data.text);
      setMessage(!data.text ? copy.notHeard : data.usedExample ? copy.exampleVoice : null);
    } catch {
      setMessage(copy.voiceFailed);
    }
    setStatus("idle");
  }

  async function start() {
    setMessage(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setMessage(copy.micBlocked);
      return;
    }
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream);
    discard.current = false;
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      if (discard.current) setStatus("idle");
      else void finish(new Blob(chunks, { type: rec.mimeType }));
    };
    recorder.current = rec;
    setSeconds(0);
    setStatus("recording");
    rec.start();
  }

  const cancel = () => {
    discard.current = true;
    stop();
  };

  return { status, seconds, message, supported, start, stop, cancel };
}

/**
 * With words, it is the main action: talking is the easy way in, so it invites people before
 * they have typed anything. Once there is text, it steps back and Send takes over.
 */
export function MicButton({ label, text, onClick, disabled }: { label: string; text?: string; onClick: () => void; disabled?: boolean }) {
  const icon = (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11.5a7 7 0 0 0 14 0M12 18.5V21" />
    </svg>
  );
  if (text) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        title={label}
        className="bacon-nudge flex h-11 flex-none cursor-pointer items-center gap-2 rounded-md bg-primary pl-3 pr-4 text-body font-semibold text-primary-ink hover:bg-primary-hover disabled:cursor-default disabled:opacity-40"
      >
        {icon}
        {text}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-md bg-surface-200 text-ink hover:bg-line disabled:cursor-default disabled:opacity-40"
    >
      {icon}
    </button>
  );
}

/** Takes the place of the text field while someone is talking. */
export function RecordingBar({ copy, status, seconds, onStop, onCancel }: { copy: VoiceCopy; status: Status; seconds: number; onStop: () => void; onCancel: () => void }) {
  if (status === "working") {
    return (
      <p role="status" className="flex min-h-11 flex-1 items-center px-3 text-body text-ink-muted">
        {copy.transcribing}
      </p>
    );
  }
  return (
    // A black bar with a pulsing snout dot while recording, so nobody wonders whether the mic is on.
    <div className="flex min-h-11 flex-1 items-center gap-2 rounded-md bg-primary p-1 pl-2 text-primary-ink">
      <button type="button" onClick={onCancel} className="min-h-11 flex-none cursor-pointer rounded-md px-2 text-small font-medium text-primary-ink underline underline-offset-2">
        {copy.cancel}
      </button>
      <span role="status" className="flex min-w-0 flex-1 items-center gap-1.5 text-body font-medium">
        <span className="h-2.5 w-2.5 flex-none rounded-pill bg-signal-danger" style={{ animation: "bacon-dot 1.2s infinite" }} aria-hidden="true" />
        <span className="sr-only truncate sm:not-sr-only">{copy.listening}</span>
        <span className="flex-none tabular-nums text-primary-ink/70">
          {clock(seconds)}
          <span className="hidden sm:inline"> / {clock(MAX_SECONDS)}</span>
        </span>
      </span>
      <button type="button" onClick={onStop} className="flex h-11 flex-none cursor-pointer items-center gap-2 rounded-md bg-surface-100 px-3.5 text-small font-medium text-ink hover:bg-fill-hover">
        <span className="h-3 w-3 flex-none rounded-[3px] bg-primary" aria-hidden="true" />
        {copy.stop}
      </button>
    </div>
  );
}
