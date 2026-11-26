"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n/client";

// Moving around the Interviews pages: back to all rounds, and between rounds in time order.

const Chevron = ({ left }: { left?: boolean }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={left ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
  </svg>
);

/** "← All rounds", at the top of a round's page or the set-up of a new one. */
export function BackToRounds() {
  const t = useT().mapping.index;
  return (
    <Link href="/mapping" className="-ml-2 inline-flex min-h-control w-fit items-center gap-1 rounded-pill px-2 text-small font-medium text-ink-muted no-underline hover:bg-fill-hover hover:text-ink-strong">
      <Chevron left />
      {t.allRounds}
    </Link>
  );
}

export type PagerRound = { token: string; label: string; date: string };

/** The round before and after this one, so a baseline and its follow-ups can be read in order. */
export function RoundPager({ earlier, later }: { earlier: PagerRound | null; later: PagerRound | null }) {
  const t = useT().mapping.index;
  if (!earlier && !later) return null;
  const link = (r: PagerRound, label: string, next: boolean) => (
    <Link
      href={`/mapping/rounds/${r.token}`}
      className={`glass flex min-h-16 flex-1 items-center gap-3 rounded-2xl bg-surface-100 px-4 py-3 text-ink no-underline shadow-ring-1 hover:shadow-ring-3 ${next ? "justify-end text-right" : ""}`}
    >
      {!next && <Chevron left />}
      <span className="flex min-w-0 flex-col">
        <span className="text-meta text-ink-muted">{label}</span>
        <span className="truncate text-body font-medium text-ink-strong">{r.label}</span>
        <span className="text-meta text-ink-subtle">{r.date}</span>
      </span>
      {next && <Chevron />}
    </Link>
  );
  return (
    <nav aria-label={t.allRounds} className="flex flex-col gap-3 sm:flex-row">
      {earlier ? link(earlier, t.previous, false) : <span className="hidden flex-1 sm:block" />}
      {later ? link(later, t.next, true) : <span className="hidden flex-1 sm:block" />}
    </nav>
  );
}
