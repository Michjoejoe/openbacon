import type { InterviewCopy } from "@/lib/interview/copy";
import type { WeekTask } from "@/lib/interview/types";

/** New hours on a task. Fewer hours means the AI saving can't be more than the task itself. */
export function withHours(task: WeekTask, hours: number): WeekTask {
  return {
    ...task,
    minutesPerWeek: Math.round(hours * 60),
    aiIdea: task.aiIdea ? { ...task.aiIdea, hoursSavedPerWeek: Math.min(task.aiIdea.hoursSavedPerWeek, hours) } : null,
  };
}

export const replaceTask = (tasks: WeekTask[], next: WeekTask) => tasks.map((x) => (x.id === next.id ? next : x));

export const removeTask = (tasks: WeekTask[], id: string) => tasks.filter((x) => x.id !== id);

/** "week" for "… / week". copy.ts has no key of its own for it, so it is taken from perWeek ("h/week", "t/uge"). */
export const weekUnit = (c: InterviewCopy) => c.perWeek.split("/")[1] ?? "week";
