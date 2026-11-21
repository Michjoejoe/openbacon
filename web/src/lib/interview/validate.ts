import type { CaptureCard } from "../mapping/types";
import type { InterviewLanguage } from "./types";

// Shared checks for what the public interview routes accept from a browser.

export const INTERVIEW_LANGUAGES: ReadonlySet<string> = new Set<InterviewLanguage>(["da", "sv", "no", "fi", "en"]);

// A week has 168 hours; anything above that is a typo or an attack.
const MAX_MINUTES_PER_WEEK = 168 * 60;

export const isCard = (c: unknown): c is CaptureCard => {
  const card = c as Partial<CaptureCard> | null;
  return (
    typeof card?.title === "string" &&
    !!card.title.trim() &&
    card.title.length <= 200 &&
    typeof card.minutesPerWeek === "number" &&
    Number.isFinite(card.minutesPerWeek) &&
    card.minutesPerWeek >= 0 &&
    card.minutesPerWeek <= MAX_MINUTES_PER_WEEK &&
    (card.libraryId === null || typeof card.libraryId === "string")
  );
};
