"use client";

import { useSyncExternalStore } from "react";
import { rangeFor, type SizeRangeId } from "./company-size";

// The start plan: the first things an AI lead does in Bacon, in order.
// Progress is kept in the browser for now and moves to Supabase in step 2.

export type StepId = "company" | "departments" | "accounting" | "logins" | "interviews" | "register" | "decision" | "invite";

// Titles, reasons and button labels per step are in the dictionary (i18n/messages/onboarding.ts, plan.steps).
export type PlanStep = {
  id: StepId;
  minutes: number;
  href: string;
};

export const planSteps: PlanStep[] = [
  { id: "company", minutes: 1, href: "/onboarding" },
  { id: "departments", minutes: 2, href: "/start" },
  { id: "interviews", minutes: 2, href: "/mapping" },
  { id: "logins", minutes: 2, href: "/onboarding?step=sources" },
  { id: "register", minutes: 5, href: "/register" },
  { id: "decision", minutes: 2, href: "/" },
  { id: "invite", minutes: 1, href: "/settings#members" },
];

export type { Goal } from "./priority";
import type { Goal } from "./priority";

export type Department = { name: string; people: number | null };

export type InterviewSetup = {
  intro: string;
  questions: string[];
  minutes: 5 | 10 | 15 | 20;
  delivery: "email" | "link";
  // Only the count is kept. Addresses are used to send the link and never linked to answers.
  recipientCount: number;
};

export { MIN_GROUP_SIZE } from "./privacy";

export type PlanState = {
  done: StepId[];
  departments?: Department[];
  // size is from an older version that asked for an exact number.
  company?: { name: string; sizeRange?: SizeRangeId; size?: number; country: string; language: string; website?: string; industry?: string };
  // What Bacon read from the website, and what the AI lead did with the suggestions.
  profile?: { summary: string; customers: string | null; picks: { id: string; why: string }[] };
  addedIdeas?: string[];
  dismissedIdeas?: string[];
  goals?: Goal[];
  sources?: string[];
  teams?: string[];
  interview?: InterviewSetup;
  owners?: Record<string, string>; // tool id -> owner name
  invites?: { email: string; role: "admin" | "viewer" }[];
  onboarded?: boolean;
};

const KEY = "bacon.startPlan.v1";
const EMPTY: PlanState = { done: [] };
const listeners = new Set<() => void>();

let cachedRaw: string | null = null;
let cachedState: PlanState = EMPTY;

function read(): PlanState {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return cachedState;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedState = raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
    } catch {
      cachedState = EMPTY;
    }
  }
  return cachedState;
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

export function useStartPlan() {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function updatePlan(change: (state: PlanState) => PlanState) {
  const next = change(read());
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode or blocked storage: keep it in memory for this visit.
    cachedRaw = JSON.stringify(next);
    cachedState = next;
  }
  listeners.forEach((l) => l());
}

export function markDone(...ids: StepId[]) {
  updatePlan((s) => ({ ...s, done: Array.from(new Set([...s.done, ...ids])) }));
}

export function nextStep(state: PlanState) {
  return planSteps.find((s) => !state.done.includes(s.id));
}

export function companyRange(company: PlanState["company"]) {
  if (!company) return null;
  return company.sizeRange ?? (company.size ? rangeFor(company.size).id : null);
}
