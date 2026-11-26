"use client";

import { formatHours } from "@/lib/interview/week-map";

const STEP = 0.5;
const MAX = 60;

// Hours a week as minus and plus, big enough for a thumb, instead of tiny browser arrows.
export function HoursStepper({ hours, label, onChange }: { hours: number; label: string; onChange: (hours: number) => void }) {
  // Stored in half hours, the same steps the field shows.
  const set = (next: number) => onChange(Math.max(0, Math.min(MAX, Math.round(next / STEP) * STEP)));
  return (
    <div role="group" aria-label={label} className="flex h-11 w-[132px] flex-none items-center rounded-md border border-line-strong bg-surface-100 focus-within:border-ink">
      <button type="button" aria-label={`${label}: −½`} disabled={hours <= 0} onClick={() => set(hours - STEP)} className="flex h-full w-10 flex-none cursor-pointer items-center justify-center rounded-l-md text-card-title hover:bg-surface-200 disabled:cursor-default disabled:opacity-30">
        −
      </button>
      <input
        type="number"
        inputMode="decimal"
        aria-label={label}
        min={0}
        max={MAX}
        step={STEP}
        value={formatHours(hours)}
        onChange={(e) => set(Number(e.target.value) || 0)}
        className="no-spin h-full w-full min-w-0 bg-transparent text-center text-body font-semibold text-ink outline-none"
      />
      <button type="button" aria-label={`${label}: +½`} disabled={hours >= MAX} onClick={() => set(hours + STEP)} className="flex h-full w-10 flex-none cursor-pointer items-center justify-center rounded-r-md text-card-title hover:bg-surface-200 disabled:cursor-default disabled:opacity-30">
        +
      </button>
    </div>
  );
}
