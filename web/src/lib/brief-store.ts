"use client";

import { useSyncExternalStore } from "react";
import type { Brief, SectionId } from "./use-case-brief";

// The AI lead's edits and confirmations of use case briefs. Kept in the browser until
// Supabase is connected; then they move to the use_cases table.

export type BriefEdits = Record<string, { brief?: Partial<{ [K in SectionId]: Partial<Brief[K]> }>; confirmed?: SectionId[] }>;

const KEY = "bacon.briefs.v1";
const EMPTY: BriefEdits = {};
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cached: BriefEdits = EMPTY;

function read(): BriefEdits {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return cached;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cached = raw ? JSON.parse(raw) : EMPTY;
    } catch {
      cached = EMPTY;
    }
  }
  return cached;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => e.key === KEY && listener();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export const useBriefEdits = () => useSyncExternalStore(subscribe, read, () => EMPTY);

function write(next: BriefEdits) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    cachedRaw = JSON.stringify(next);
    cached = next;
  }
  listeners.forEach((l) => l());
}

export function saveSection<K extends SectionId>(useCaseId: string, section: K, values: Partial<Brief[K]>, confirm: boolean) {
  const all = read();
  const current = all[useCaseId] ?? {};
  const confirmed = new Set(current.confirmed ?? []);
  if (confirm) confirmed.add(section);
  write({
    ...all,
    [useCaseId]: { brief: { ...current.brief, [section]: { ...current.brief?.[section], ...values } }, confirmed: [...confirmed] },
  });
}

export function confirmSections(useCaseId: string, sections: SectionId[]) {
  const all = read();
  const current = all[useCaseId] ?? {};
  write({ ...all, [useCaseId]: { ...current, confirmed: [...new Set([...(current.confirmed ?? []), ...sections])] } });
}

/** The server's draft with the AI lead's edits on top. */
export function mergeBrief(base: { brief: Brief; confirmed: SectionId[] }, edits: BriefEdits[string] | undefined) {
  if (!edits) return base;
  const brief = { ...base.brief };
  for (const key of Object.keys(edits.brief ?? {}) as SectionId[]) {
    // Each section is a flat object, so a shallow merge per section is enough.
    (brief as Record<SectionId, unknown>)[key] = { ...base.brief[key], ...edits.brief?.[key] };
  }
  return { brief, confirmed: [...new Set([...base.confirmed, ...(edits.confirmed ?? [])])] };
}
