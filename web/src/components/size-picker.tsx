"use client";

import { SIZE_RANGES, planForRange, type SizeRangeId } from "@/lib/company-size";
import { useT } from "@/lib/i18n/client";

export function SizePicker({ value, onChange, id }: { value: SizeRangeId | null; onChange: (id: SizeRangeId) => void; id: string }) {
  const t = useT().onboarding;
  return (
    <div className="flex flex-col gap-2">
      <span id={id} className="text-small font-medium">
        {t.sizePicker.employees}
      </span>
      <div role="radiogroup" aria-labelledby={id} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {SIZE_RANGES.map((r) => {
          const on = r.id === value;
          return (
            <button
              key={r.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(r.id)}
              className={`h-12 cursor-pointer rounded-md text-body font-semibold transition-colors ${
                on ? "bg-primary text-primary-ink" : "border border-line-strong bg-surface-100 hover:border-ink"
              }`}
            >
              {t.sizes[r.id]}
            </button>
          );
        })}
      </div>
      <span className="text-meta text-ink-muted">
        {value ? t.sizePicker.fits(planForRange(value)) : t.sizePicker.roughly}
      </span>
    </div>
  );
}
