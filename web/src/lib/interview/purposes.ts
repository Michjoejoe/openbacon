// What a mapping round is for (docs/plan-interview-formaal.md). The purpose decides the
// question, how the interviewer follows up, what a card holds and what becomes a use case.
// A new topic later is a new entry here, not a rebuild of the interviewer.

export type Purpose = "ai_use_cases" | "challenges";
export const PURPOSES: Purpose[] = ["ai_use_cases", "challenges"];
export const DEFAULT_PURPOSE: Purpose = "ai_use_cases";

export const isPurpose = (value: unknown): value is Purpose => typeof value === "string" && (PURPOSES as string[]).includes(value);
export const purposeOr = (value: unknown): Purpose => (isPurpose(value) ? value : DEFAULT_PURPOSE);

/** The three kinds of challenge, and the kind of fix one needs. */
export type ChallengeKind = "task" | "process" | "coordination";
export const CHALLENGE_KINDS: ChallengeKind[] = ["task", "process", "coordination"];
export type Fix = "ai" | "automation" | "process";
export const FIXES: Fix[] = ["ai", "automation", "process"];

export const isKind = (value: unknown): value is ChallengeKind => typeof value === "string" && (CHALLENGE_KINDS as string[]).includes(value);
export const isFix = (value: unknown): value is Fix => typeof value === "string" && (FIXES as string[]).includes(value);

/** The question employees see first, in the organisation's language. The AI lead can change it. */
const QUESTIONS: Record<Purpose, { da: string; en: string }> = {
  ai_use_cases: { da: "Hvad tager for lang tid i din uge?", en: "What takes too long in your week?" },
  challenges: { da: "Hvad gør din arbejdsdag sværere, end den behøver at være?", en: "What makes your working day harder than it needs to be?" },
};
export const questionFor = (purpose: Purpose, language: string) => (language === "da" ? QUESTIONS[purpose].da : QUESTIONS[purpose].en);

/** What the organisation says before the first question. */
export const INTROS: Record<Purpose, string> = {
  ai_use_cases: "We want to find out where AI can save you time. There are no wrong answers.",
  challenges: "We want to understand what makes the work harder than it needs to be. There are no wrong answers.",
};

/** Themes the interviewer uses as a guide, in English; the agent asks them in the interview language. */
export const THEMES: Record<Purpose, string[]> = {
  ai_use_cases: [
    "Walk me through a normal week. What takes up most of your time?",
    "Which tasks feel repetitive, like copying or retyping?",
    "Do you already use AI tools at work? For what?",
  ],
  challenges: [
    "Walk me through a normal week. Where does the work get stuck or take longer than it should?",
    "Where do handoffs to other teams cause waiting, rework or mistakes?",
    "Where does information get lost, or is it unclear who decides?",
  ],
};

/**
 * Which findings become use cases. In an AI round every card does, as before. In a challenges
 * round only the ones AI or automation can fix; the rest wait for the baseline report.
 */
export const becomesUseCase = (purpose: Purpose, fix: Fix | null | undefined) => purpose === "ai_use_cases" || fix === "ai" || fix === "automation";
