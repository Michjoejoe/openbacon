"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { MIN_GROUP_SIZE, type Department } from "@/lib/start-plan";

export const departmentsValid = (list: Department[]) =>
  list.length > 0 && list.every((d) => d.name.trim().length > 0 && (d.people ?? 0) > 0);

// Reads "Sales<tab>24", "Sales;24", "Sales, 24" or just "Sales", one per line (a copy from Excel works).
function parseList(text: string): Department[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, ...rest] = line.split(/\t|;|,(?=\s*\d)/);
      const n = Number((rest.join(" ").match(/\d+/) ?? [])[0]);
      return { name: name.trim(), people: Number.isFinite(n) && n > 0 ? n : null };
    })
    .filter((d) => d.name.length > 0);
}

/**
 * Departments with headcount only. Never names of employees: Bacon works at team level.
 * Controlled: the parent decides when to save.
 */
export function DepartmentsEditor({
  value,
  onChange,
  companySizeLabel,
}: {
  value: Department[];
  onChange: (next: Department[]) => void;
  companySizeLabel?: string;
}) {
  const t = useT().onboarding.departments;
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [focusRow, setFocusRow] = useState<{ index: number; field: "name" | "people" } | null>(null);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    if (!focusRow) return;
    inputs.current[`${focusRow.field}-${focusRow.index}`]?.focus();
    setFocusRow(null);
  }, [focusRow]);

  const names = new Set(value.map((d) => d.name.trim().toLowerCase()));
  // Suggested names in the reader's language: they become the department's name.
  const suggestions = t.suggestions.filter((s) => !names.has(s.toLowerCase()));
  const total = value.reduce((sum, d) => sum + (d.people ?? 0), 0);
  const small = value.filter((d) => d.people !== null && d.people > 0 && d.people < MIN_GROUP_SIZE);

  const update = (i: number, patch: Partial<Department>) => onChange(value.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const remove = (i: number) => onChange(value.filter((_, j) => j !== i));
  const add = (name: string) => {
    onChange([...value, { name, people: null }]);
    setFocusRow({ index: value.length, field: name ? "people" : "name" });
  };

  function addFromPaste() {
    const parsed = parseList(pasteText).filter((d) => !names.has(d.name.toLowerCase()));
    if (parsed.length) onChange([...value, ...parsed]);
    setPasteText("");
    setPasteOpen(false);
  }

  return (
    <div className="flex flex-col gap-4">
      {suggestions.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="text-meta font-medium text-ink-muted">{t.quickAdd}</span>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => add(s)}
                className="flex h-11 cursor-pointer items-center gap-1 rounded-pill border border-line-strong bg-surface-100 lg:h-9 pl-2.5 pr-3.5 text-meta font-medium hover:border-ink"
              >
                <span aria-hidden="true" className="text-body leading-none">+</span>
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {value.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-small text-ink-muted">
          {t.empty}
        </p>
      ) : (
        <ul className="flex flex-col gap-2" aria-label={t.listLabel}>
          {value.map((d, i) => {
            const tooSmall = d.people !== null && d.people > 0 && d.people < MIN_GROUP_SIZE;
            return (
              <li key={i} className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <label className="sr-only" htmlFor={`dep-name-${i}`}>
                    {t.name}
                  </label>
                  <input
                    id={`dep-name-${i}`}
                    ref={(el) => {
                      inputs.current[`name-${i}`] = el;
                    }}
                    value={d.name}
                    placeholder={t.name}
                    onChange={(e) => update(i, { name: e.target.value })}
                    className="h-11 min-w-0 flex-1 rounded-md border border-line-strong bg-surface-100 px-3.5 text-body outline-none focus:border-ink"
                  />
                  <label className="sr-only" htmlFor={`dep-people-${i}`}>
                    {t.peopleIn(d.name)}
                  </label>
                  <div className="flex h-11 w-[118px] flex-none items-center rounded-md border border-line-strong bg-surface-100 pr-3 focus-within:border-ink">
                    <input
                      id={`dep-people-${i}`}
                      ref={(el) => {
                        inputs.current[`people-${i}`] = el;
                      }}
                      inputMode="numeric"
                      value={d.people ?? ""}
                      placeholder="0"
                      onChange={(e) => {
                        const n = e.target.value.replace(/\D/g, "");
                        update(i, { people: n ? Number(n) : null });
                      }}
                      className="h-full w-full min-w-0 bg-transparent pl-3.5 text-right text-body outline-none"
                    />
                    <span className="pl-1.5 text-meta text-ink-muted">{t.people}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(i)}
                    aria-label={t.remove(d.name)}
                    className="flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-pill text-ink-muted hover:bg-surface-200 hover:text-ink"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  </button>
                </div>
                {tooSmall && (
                  <span className="pl-1 text-caption text-ink-muted">
                    {t.tooSmall(MIN_GROUP_SIZE)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => add("")}
          className="flex min-h-control cursor-pointer items-center gap-1.5 rounded-pill px-4 text-small font-semibold hover:bg-surface-200"
        >
          <span aria-hidden="true" className="text-lg leading-none">+</span> {t.add}
        </button>
        <button
          type="button"
          aria-expanded={pasteOpen}
          onClick={() => setPasteOpen((o) => !o)}
          className="flex min-h-control cursor-pointer items-center rounded-pill px-4 text-small font-semibold hover:bg-surface-200"
        >
          {t.paste}
        </button>
      </div>

      {pasteOpen && (
        <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface-100 p-3">
          <label htmlFor="dep-paste" className="text-meta font-medium">
            {t.pasteLabel}
          </label>
          <textarea
            id="dep-paste"
            rows={4}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={t.pastePlaceholder}
            className="rounded-md border border-line-strong bg-surface-100 p-3 font-mono text-meta outline-none focus:border-ink"
          />
          <button
            type="button"
            disabled={!pasteText.trim()}
            onClick={addFromPaste}
            className="min-h-control cursor-pointer self-end rounded-md bg-primary px-3.5 text-small font-semibold text-primary-ink disabled:cursor-default disabled:opacity-50"
          >
            {t.addFromList(parseList(pasteText).length)}
          </button>
        </div>
      )}

      <div className="flex flex-col gap-1.5 border-t border-line pt-4 text-meta text-ink-muted">
        <span>
          <b className="text-ink">{value.length}</b> {t.count(value.length)} ·{" "}
          <b className="text-ink">{total}</b> {t.peopleCount(total)}
          {companySizeLabel ? t.company(companySizeLabel) : ""}
          {small.length > 0 && t.grouped(small.length)}
        </span>
        <span>{t.fromLogins}</span>
      </div>
    </div>
  );
}
