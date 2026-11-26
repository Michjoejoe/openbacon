"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { sendPulse } from "@/app/p/[key]/actions";
import { programmeCopy } from "@/lib/programmes/copy";
import type { RespondentMode } from "@/lib/programmes/config";
import { Mascot } from "../brand";
import { Button, Input, Textarea } from "../ui";

const STEP = 15;
const MAX = 600;

// Minutes as minus and plus, big enough for a thumb.
function MinutesStepper({ value, label, unit, onChange }: { value: number; label: string; unit: string; onChange: (v: number) => void }) {
  const set = (next: number) => onChange(Math.max(0, Math.min(MAX, Math.round(next / STEP) * STEP)));
  return (
    <div role="group" aria-label={label} className="flex items-center gap-3">
      <div className="flex h-11 w-[148px] flex-none items-center rounded-md border border-line-strong bg-surface-100 focus-within:border-ink">
        <button type="button" aria-label={`${label}: −${STEP}`} disabled={value <= 0} onClick={() => set(value - STEP)} className="flex h-full w-11 flex-none cursor-pointer items-center justify-center rounded-l-md text-card-title hover:bg-surface-200 disabled:cursor-default disabled:opacity-30">
          −
        </button>
        <input type="number" inputMode="numeric" aria-label={label} min={0} max={MAX} step={STEP} value={value} onChange={(e) => set(Number(e.target.value) || 0)} className="h-full w-full min-w-0 bg-transparent text-center text-body tabular-nums text-ink-strong outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
        <button type="button" aria-label={`${label}: +${STEP}`} disabled={value >= MAX} onClick={() => set(value + STEP)} className="flex h-full w-11 flex-none cursor-pointer items-center justify-center rounded-r-md text-card-title hover:bg-surface-200 disabled:cursor-default disabled:opacity-30">
          +
        </button>
      </div>
      <span className="text-small text-ink-muted">{unit}</span>
    </div>
  );
}

function Pick({ on, children, onClick, label }: { on: boolean; children: React.ReactNode; onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      onClick={onClick}
      className={`flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-pill border px-4 text-body font-medium transition-colors ${on ? "border-primary bg-primary text-primary-ink" : "border-line-control bg-surface-000 text-ink hover:border-ink-strong"}`}
    >
      {children}
    </button>
  );
}

/** The weekly pulse: tools used, time saved, progress and what they learned. One screen, one button. */
export function PulseForm({ programmeKey, language, mode, baselineTools, already }: { programmeKey: string; language: "da" | "en"; mode: RespondentMode; baselineTools: string[]; already: boolean }) {
  const copy = programmeCopy(language);
  const router = useRouter();
  const id = useId();
  const [options, setOptions] = useState<string[]>(baselineTools);
  const [tools, setTools] = useState<string[]>([]);
  const [newTool, setNewTool] = useState("");
  const [minutes, setMinutes] = useState(0);
  const [progress, setProgress] = useState<number | null>(null);
  const [learned, setLearned] = useState<string | boolean | null>(null);
  const [state, setState] = useState<"idle" | "sent" | "failed">("idle");
  const [pending, start] = useTransition();

  if (state === "sent") {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center">
        <Mascot scene="scenes/scene-6-hammock" width={200} />
        <p className="text-body font-medium text-ink-strong" role="status">
          {copy.thanks}
        </p>
        <Button variant="secondary" onClick={() => setState("idle")}>
          {copy.again}
        </Button>
      </div>
    );
  }

  const toggle = (tool: string) => setTools((all) => (all.includes(tool) ? all.filter((t) => t !== tool) : [...all, tool]));
  const addTool = () => {
    const name = newTool.replace(/\s+/g, " ").trim().slice(0, 60);
    if (!name) return;
    if (!options.some((o) => o.toLowerCase() === name.toLowerCase())) setOptions((all) => [...all, name]);
    if (!tools.some((t) => t.toLowerCase() === name.toLowerCase())) setTools((all) => [...all, name]);
    setNewTool("");
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const ok = await sendPulse(programmeKey, { tools, minutes, progress, learned: typeof learned === "string" ? learned.trim() || undefined : learned ?? undefined });
      setState(ok ? "sent" : "failed");
      if (ok) router.refresh();
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      {already && <p className="text-small text-ink-muted">{copy.already}</p>}

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-1 text-body font-medium text-ink-strong">{copy.pulseTools}</legend>
        <p className="text-meta text-ink-subtle">{copy.pulseToolsHelp}</p>
        {options.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {options.map((tool) => (
              <Pick key={tool} on={tools.includes(tool)} onClick={() => toggle(tool)}>
                {tool}
              </Pick>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <Input
            id={`${id}-tool`}
            aria-label={copy.pulseAddTool}
            placeholder={copy.pulseAddTool}
            maxLength={60}
            value={newTool}
            onChange={(e) => setNewTool(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addTool();
              }
            }}
          />
          <Button variant="secondary" onClick={addTool} disabled={!newTool.trim()}>
            {copy.pulseAdd}
          </Button>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2.5 text-body font-medium text-ink-strong">{copy.pulseMinutes}</legend>
        <MinutesStepper value={minutes} label={copy.pulseMinutes} unit={copy.minutes} onChange={setMinutes} />
      </fieldset>

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2.5 text-body font-medium text-ink-strong">{copy.pulseProgress}</legend>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <Pick key={n} on={progress === n} onClick={() => setProgress(n)} label={copy.pulseProgressScale[n - 1] ? `${n}: ${copy.pulseProgressScale[n - 1]}` : String(n)}>
              {n}
            </Pick>
          ))}
        </div>
        <div className="flex max-w-[264px] justify-between text-caption text-ink-subtle" aria-hidden="true">
          <span>{copy.pulseProgressScale[0]}</span>
          <span>{copy.pulseProgressScale[4]}</span>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2.5">
        {mode === "ambassador" ? (
          <>
            <legend className="mb-2.5 text-body font-medium text-ink-strong">{copy.pulseLearned}</legend>
            <Textarea id={`${id}-learned`} aria-label={copy.pulseLearned} rows={2} maxLength={300} placeholder={copy.learnedPlaceholder} value={typeof learned === "string" ? learned : ""} onChange={(e) => setLearned(e.target.value)} />
          </>
        ) : (
          <>
            <legend className="mb-2.5 text-body font-medium text-ink-strong">{copy.pulseLearnedYesNo}</legend>
            <div className="flex gap-2">
              <Pick on={learned === true} onClick={() => setLearned(true)}>
                {copy.yes}
              </Pick>
              <Pick on={learned === false} onClick={() => setLearned(false)}>
                {copy.no}
              </Pick>
            </div>
          </>
        )}
      </fieldset>

      {state === "failed" && (
        <p role="alert" className="text-small text-signal-danger">
          {copy.failed}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending} className="w-full md:w-auto md:self-start">
        {pending ? copy.sending : copy.send}
      </Button>
    </form>
  );
}
