import { describe, expect, it } from "vitest";
import type { WeekTask } from "./types";
import { applyToolCall, cardGaps, plainReply, hardStopTurns, interviewState, MAX_TASKS, parseToolCall, savedHours, targetTurns, totalHours } from "./week-map";

let n = 0;
const id = () => `t${n++}`;

const add = (tasks: WeekTask[], title: string, minutes: number) => {
  const call = parseToolCall("add_task", { title, minutes_per_week: minutes })!;
  return applyToolCall(tasks, call, id).tasks;
};

describe("parseToolCall", () => {
  it("rejects wrong shapes instead of guessing", () => {
    expect(parseToolCall("add_task", { title: "", minutes_per_week: 60 })).toBeNull();
    expect(parseToolCall("add_task", { title: "Notes", minutes_per_week: "60" })).toBeNull();
    expect(parseToolCall("suggest_ai", { id: "t1", idea: "x" })).toBeNull();
    expect(parseToolCall("delete_everything", {})).toBeNull();
  });
});

describe("applyToolCall", () => {
  it("adds, updates and removes cards", () => {
    let tasks = add([], "  Call   notes into the CRM ", 300);
    expect(tasks[0]).toMatchObject({ title: "Call notes into the CRM", minutesPerWeek: 300 });

    const update = parseToolCall("update_task", { id: tasks[0].id, minutes_per_week: 360 })!;
    tasks = applyToolCall(tasks, update, id).tasks;
    expect(tasks[0].minutesPerWeek).toBe(360);
    expect(tasks[0].title).toBe("Call notes into the CRM");

    tasks = applyToolCall(tasks, parseToolCall("remove_task", { id: tasks[0].id })!, id).tasks;
    expect(tasks).toEqual([]);
  });

  it("never lets an AI idea save more time than the task takes", () => {
    const tasks = add([], "Quotes", 120);
    const idea = parseToolCall("suggest_ai", { id: tasks[0].id, idea: "Draft quotes", hours_saved_per_week: 9 })!;
    const out = applyToolCall(tasks, idea, id).tasks;
    expect(out[0].aiIdea?.hoursSavedPerWeek).toBe(2);
    expect(savedHours(out)).toBe(2);
    expect(totalHours(out)).toBe(2);
  });

  it("clamps silly estimates", () => {
    expect(add([], "Everything", 100000)[0].minutesPerWeek).toBe(3600);
    expect(add([], "Nothing", -20)[0].minutesPerWeek).toBe(0);
  });

  it("stops at the maximum number of cards and says so", () => {
    let tasks: WeekTask[] = [];
    for (let i = 0; i < MAX_TASKS; i++) tasks = add(tasks, `Task ${i}`, 30);
    const outcome = applyToolCall(tasks, parseToolCall("add_task", { title: "One more", minutes_per_week: 30 })!, id);
    expect(outcome.isError).toBe(true);
    expect(outcome.tasks).toHaveLength(MAX_TASKS);
  });

  it("reports an unknown card as an error to the model", () => {
    const outcome = applyToolCall([], parseToolCall("update_task", { id: "nope", title: "x" })!, id);
    expect(outcome.isError).toBe(true);
  });
});

describe("interviewState", () => {
  const card = (over: Partial<WeekTask> = {}): WeekTask => ({ id: "a", title: "Call notes into the CRM", minutesPerWeek: 120, whyManual: null, aiIdea: null, ...over });
  const full = (id: string): WeekTask => card({ id, whyManual: "Teams and the CRM aren't connected.", aiIdea: { text: "Draft notes from the transcript.", hoursSavedPerWeek: 1 } });

  it("gives a five-minute interview about ten quick exchanges, with a hard stop after", () => {
    expect(targetTurns(5)).toBe(10);
    expect(hardStopTurns(5)).toBe(16);
  });

  it("asks for a concrete example when nothing concrete has come up", () => {
    expect(interviewState([], 2, 5).text).toContain("one example from last week");
  });

  it("goes deep on an open card before moving on", () => {
    const { text } = interviewState([card()], 2, 5);
    expect(text).toContain('Deepen "Call notes into the CRM"');
    expect(text).toContain("why it is still done by hand");
  });

  it("wraps up once there are three solid cards", () => {
    expect(interviewState([full("a"), full("b"), full("c")], 3, 5).text).toContain("call finish_interview");
  });

  it("wraps up when time is up, and forces the end shortly after", () => {
    expect(interviewState([full("a")], 16, 5).text).toContain("Time is up");
    expect(interviewState([full("a")], 17, 5).mustFinish).toBe(false);
    expect(interviewState([full("a")], 18, 5).mustFinish).toBe(true);
  });

  it("knows a card is complete once it has the reason and an idea", () => {
    expect(cardGaps(full("a"))).toEqual([]);
    expect(cardGaps(card())).toHaveLength(2);
  });
});

describe("plainReply", () => {
  it("strips markdown so the chat shows clean text", () => {
    expect(plainReply("**Mødereferater:** cirka 8 møder\n- Punkt\n## Titel")).toBe("Mødereferater: cirka 8 møder\nPunkt\nTitel");
  });
});

describe("long ideas", () => {
  it("are cut at a word with an ellipsis, never mid-word", () => {
    const tasks = applyToolCall([], { name: "add_task", input: { title: "Notes", minutes_per_week: 60 } }, () => "a").tasks;
    const long = "Teams-møder transskriberes og et udkast lægges i HubSpot hvor sælgeren retter og godkender det inden det gemmes og kunderne skal informeres om optagelsen på forhånd";
    const idea = applyToolCall(tasks, { name: "suggest_ai", input: { id: "a", idea: long, hours_saved_per_week: 0.5 } }, () => "b").tasks[0].aiIdea!.text;
    expect(idea.length).toBeLessThanOrEqual(160);
    expect(idea.endsWith("…")).toBe(true);
    expect(long.includes(idea.slice(0, -1).trimEnd())).toBe(true);
  });
});
