import type { TurnRequest, TurnResponse, WeekTask } from "./types";
import { applyToolCall, type ToolCall } from "./week-map";

// A fixed example conversation used when no ANTHROPIC_API_KEY is set. It runs the same
// week-map code as the real agent, so the whole interview can be tried and tested.

type Lang = "da" | "en";
type Step = { da: string; en: string; calls: (tasks: WeekTask[], lang: Lang) => ToolCall[] };

const t = (lang: Lang, da: string, en: string) => (lang === "da" ? da : en);

const last = (tasks: WeekTask[]) => tasks[tasks.length - 1]?.id ?? "";

const steps: Step[] = [
  {
    da: "Referater efter kundeopkald lyder som en stor del af ugen. Hvor lang tid går der med dem, og hvor ender de?",
    en: "Call notes sound like a big part of your week. How long do they take, and where do they end up?",
    calls: (_, l) => [{ name: "add_task", input: { title: t(l, "Referater ind i CRM", "Call notes into the CRM"), minutes_per_week: 300, why_manual: null } }],
  },
  {
    da: "Det giver mening. Er der andre opgaver, der føles som at kopiere eller taste det samme igen?",
    en: "That makes sense. Are there other tasks that feel like copying or retyping the same thing?",
    calls: (tasks, l) => [
      { name: "update_task", input: { id: tasks[0]?.id ?? "", minutes_per_week: 360, why_manual: t(l, "Tastes i hånden efter hvert opkald", "Typed by hand after every call") } },
      { name: "suggest_ai", input: { id: tasks[0]?.id ?? "", idea: t(l, "Opkald transskriberes, og et referat lander selv i CRM.", "Calls are transcribed and a summary goes into the CRM automatically."), hours_saved_per_week: 4 } },
    ],
  },
  {
    da: "Tilbud fra bunden hver gang, med priser fra tre ark. Hvor mange tilbud laver du typisk om ugen?",
    en: "Quotes from scratch each time, with prices from three sheets. How many quotes do you usually make a week?",
    calls: (_, l) => [{ name: "add_task", input: { title: t(l, "Tilbud fra bunden", "Quotes built from scratch"), minutes_per_week: 180, why_manual: t(l, "Priserne ligger i tre forskellige ark", "Prices live in three separate sheets") } }],
  },
  {
    da: "Tak, det er et godt billede af din uge. Du har to store opgaver, hvor AI kan give dig flere timer tilbage. Du kan nu tjekke og rette dine use cases, før noget bliver sendt.",
    en: "Thanks, that's a clear picture of your week. You have two big tasks where AI could give you hours back. You can now check and edit your use cases before anything is sent.",
    calls: (tasks, l) => [
      { name: "suggest_ai", input: { id: last(tasks), idea: t(l, "Et tilbudsudkast bygges ud fra prisarkene og kundens forespørgsel.", "A quote draft is built from the price sheets and the customer's request."), hours_saved_per_week: 2 } },
      { name: "finish_interview", input: {} },
    ],
  },
];

let counter = 0;
const newId = () => `x${(counter++).toString(36)}`;

export function exampleTurn(req: TurnRequest): TurnResponse {
  const userTurns = req.messages.filter((m) => (m as { role?: string }).role === "user").length;
  const step = steps[Math.min(userTurns, steps.length - 1)];
  let tasks = req.tasks;
  let finished = false;
  const lang: Lang = req.config.language === "da" ? "da" : "en";
  for (const call of step.calls(tasks, lang)) {
    const outcome = applyToolCall(tasks, call, newId);
    tasks = outcome.tasks;
    finished ||= outcome.finished;
  }
  const reply = step[lang];
  const messages = [...req.messages, { role: "user", content: req.userText }, { role: "assistant", content: reply }];
  return { reply, messages, tasks, tools: req.tools ?? [], insights: req.insights ?? [], coverage: req.coverage ?? {}, finished, choices: [], usedExample: true };
}

/** Cards from the employee's text when no API key is set: one per sentence, with a rough estimate. */
export function exampleExtract(text: string): WeekTask[] {
  const sentences = text.split(/[.\n!?]+/).map((s) => s.trim()).filter((s) => s.length > 3).slice(0, 3);
  let tasks: WeekTask[] = [];
  for (const sentence of sentences) {
    const title = sentence.split(/\s+/).slice(0, 6).join(" ");
    tasks = applyToolCall(tasks, { name: "add_task", input: { title, minutes_per_week: 120, why_manual: null } }, newId).tasks;
  }
  return tasks;
}
