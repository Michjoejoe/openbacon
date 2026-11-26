// Interviewer profiles for programmes (Danish: indsats). A profile is a method defined in code: which
// purpose it builds on and what the interviewer does at each stage.
// A programme picks a profile and locks its version when it starts, so the baseline and the
// end measurement ask the same questions. The hard rules are not here: they live in the fixed
// part of agent.ts and every profile gets them. A new case is a new profile here, not a rebuild.

import type { Purpose } from "./purposes";

// A programme is conversations only: a baseline, an end measurement and follow-ups.
export type Stage = "baseline" | "end" | "followup";
export const STAGES: Stage[] = ["baseline", "end", "followup"];
export const isStage = (v: unknown): v is Stage => typeof v === "string" && (STAGES as string[]).includes(v);

/** Every stage is a conversation. */
export type InterviewStage = Stage;

export type Profile = {
  id: string;
  version: number;
  purpose: Purpose;
  name: { da: string; en: string };
  /** What the interviewer does at each conversation stage, in English, appended to the purpose's method. */
  stages: Record<InterviewStage, string>;
  // The interviewer records the AI tools people use (add_tool), not only tasks.
  asksTools?: boolean;
  // The baseline ends with one card marked as the routine to work on (set_focus).
  focus?: boolean;
  // Kept for programmes that already use it, but not offered for new ones.
  retired?: boolean;
};

const REVISIT = `Their cards from the baseline are listed under "Baseline cards". Go through them one at a time, the focus first: is the time per week still the same, and is AI now used for it? Add a card for each with add_task, using exactly the same title and the time it takes now, so before and after can be compared. Add a card only for something new that now takes real time. Then ask what they will do next to keep it going and who keeps it running, and put it in your summary.`;

const AI_ADOPTION: Profile = {
  id: "ai-adoption",
  version: 1,
  focus: true,
  retired: true,
  purpose: "ai_use_cases",
  name: { da: "AI-adoption", en: "AI adoption" },
  stages: {
    baseline: `This is the baseline of an adoption programme. Besides the usual cards, find out:
- How they use AI today, and which tools (ChatGPT, Claude, Copilot, Gemini or others). Note it in your summary, not as a card.
- Which one task they want as their first AI routine. Help them pick one that happens weekly and saves at least an hour a week. Call set_focus on that card.
- The goal for the routine: how many minutes a week it should save. Use suggest_ai on the focus card with that goal.
End only when one card is the focus and has an AI idea.`,
    end: `This is the end measurement of the adoption programme. ${REVISIT} Ask which AI tools they now use and for what, and what value they see, in their own words.`,
    followup: `This is a follow-up after the adoption programme ended. ${REVISIT} Ask honestly if the routine is still used every week; if not, what stopped it.`,
  },
};

const CHALLENGES: Profile = {
  id: "challenges",
  version: 1,
  focus: true,
  purpose: "challenges",
  name: { da: "Udfordringer", en: "Challenges" },
  stages: {
    baseline: `This is the baseline of a programme. Find the challenges as usual. Then ask which one they want to work on first, call set_focus on it, and agree on the goal in minutes a week.`,
    end: `This is the end measurement of the programme. ${REVISIT}`,
    followup: `This is a follow-up after the programme ended. ${REVISIT}`,
  },
};


// The baseline as a tender asks for it: where the company is now. Which AI tools they use, how
// many, what for and what it gives them; which standard tasks take a lot of time and how much.
// The heavy tasks become use cases to work on, each with an expected saving per week.
const TOOLS_AND_TASKS: Profile = {
  id: "tools-and-tasks",
  version: 1,
  purpose: "ai_use_cases",
  name: { da: "AI-værktøjer og opgaver", en: "AI tools and tasks" },
  asksTools: true,
  stages: {
    baseline: `This is the baseline: where they are today. Cover two things, tools first.
1. The AI tools they use today. Ask which ones (ChatGPT, Copilot, Claude, Gemini, AI inside systems they already have, or others) and record each with add_tool as soon as you hear it. For each tool find out what they use it for, how many people use it, and what value it gives them, in their own words. If they can say how much time it saves a week, add that too. If they use no AI tools, say that is fine and move on.
2. The standard tasks that take a lot of time. Record each with add_task and minutes per week as usual, and use suggest_ai with a conservative weekly saving when you understand the task. These become the use cases they will work on.
Keep tools and tasks apart: a tool is something they use, a task is work that takes time. End when the tools are covered and two to four heavy tasks have an AI idea.`,
    end: `This is the end measurement. First the tools listed under "Baseline tools": ask for each whether they still use it, what for and what it gives them now, and record it with add_tool using the same name. Add any new AI tool they started using. Then go through the tasks under "Baseline cards" one at a time: is the time per week still the same, and is AI now used for it? Add a card for each with add_task, using exactly the same title and the time it takes now, so before and after can be compared. Ask what value they see from AI now, in their own words, and put it in your summary.`,
    followup: `This is a follow-up after the programme ended. Ask which of the tools under "Baseline tools" they still use and record them with add_tool, plus any new ones. Then go through the tasks under "Baseline cards" with add_task and the time each takes now, using the same titles. Ask honestly what stopped anything that is no longer used.`,
  },
};

const ALL: Profile[] = [TOOLS_AND_TASKS, AI_ADOPTION, CHALLENGES];

export const PROFILES: readonly Profile[] = ALL;

/** The methods a new programme can pick. */
export const OFFERED_PROFILES: readonly Profile[] = ALL.filter((p) => !p.retired);

export function getProfile(id: string, version?: number): Profile | null {
  return ALL.find((p) => p.id === id && (version === undefined || p.version === version)) ?? null;
}
