// The AI tools someone already uses, as the interviewer hears them: what the tool is, what they
// use it for, how many use it and what it gives them. Only in programme methods that ask about
// tools. Pure functions, shared by the agent, the example conversation and the browser.

export const MAX_TOOLS = 12;

export type ToolUse = {
  id: string;
  name: string;
  usedFor: string | null;
  // How many people use it. In ambassador mode for the whole company, otherwise in the team.
  users: number | null;
  // What it gives them, in their own words.
  value: string | null;
  // Time it saves today, when they could say. Never more than a working week.
  minutesSavedPerWeek: number | null;
};

export type ToolUseCall =
  | { name: "add_tool"; input: { name: string; used_for: string | null; users: number | null; value: string | null; minutes_saved_per_week: number | null } }
  | { name: "update_tool"; input: { id: string; name: string | null; used_for: string | null; users: number | null; value: string | null; minutes_saved_per_week: number | null } }
  | { name: "remove_tool"; input: { id: string } };

export const TOOL_USE_CALLS = new Set(["add_tool", "update_tool", "remove_tool"]);

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const clean = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max);
const users = (n: number | null) => (n === null ? null : Math.max(1, Math.min(Math.round(n), 10_000)));
const minutes = (n: number | null) => (n === null ? null : Math.max(0, Math.min(Math.round(n), 40 * 60)));

/** Validates a raw tool call from the model. Null when the shape is wrong. */
export function parseToolUseCall(name: string, raw: unknown): ToolUseCall | null {
  if (!isObject(raw)) return null;
  const fields = { used_for: str(raw.used_for), users: num(raw.users), value: str(raw.value), minutes_saved_per_week: num(raw.minutes_saved_per_week) };
  switch (name) {
    case "add_tool": {
      const toolName = str(raw.name);
      return toolName ? { name, input: { name: toolName, ...fields } } : null;
    }
    case "update_tool": {
      const id = str(raw.id);
      return id ? { name, input: { id, name: str(raw.name), ...fields } } : null;
    }
    case "remove_tool": {
      const id = str(raw.id);
      return id ? { name, input: { id } } : null;
    }
    default:
      return null;
  }
}

export type ToolUseOutcome = { tools: ToolUse[]; result: string; isError: boolean };

export function applyToolUseCall(tools: ToolUse[], call: ToolUseCall, newId: () => string): ToolUseOutcome {
  const fail = (result: string): ToolUseOutcome => ({ tools, result, isError: true });
  switch (call.name) {
    case "add_tool": {
      if (tools.length >= MAX_TOOLS) return fail(`The list is full (${MAX_TOOLS} tools). Update an existing tool instead.`);
      const name = clean(call.input.name, 60);
      // The same tool twice is one tool: update it instead.
      const same = tools.find((t) => t.name.toLowerCase() === name.toLowerCase());
      if (same) return fail(`${same.name} is already on the list as ${same.id}. Use update_tool.`);
      const tool: ToolUse = {
        id: newId(),
        name,
        usedFor: call.input.used_for ? clean(call.input.used_for, 160) : null,
        users: users(call.input.users),
        value: call.input.value ? clean(call.input.value, 200) : null,
        minutesSavedPerWeek: minutes(call.input.minutes_saved_per_week),
      };
      return { tools: [...tools, tool], result: `Added tool ${tool.id}: ${tool.name}.`, isError: false };
    }
    case "update_tool": {
      const current = tools.find((t) => t.id === call.input.id);
      if (!current) return fail(`No tool with id ${call.input.id}.`);
      const next: ToolUse = {
        ...current,
        name: call.input.name ? clean(call.input.name, 60) : current.name,
        usedFor: call.input.used_for ? clean(call.input.used_for, 160) : current.usedFor,
        users: call.input.users !== null ? users(call.input.users) : current.users,
        value: call.input.value ? clean(call.input.value, 200) : current.value,
        minutesSavedPerWeek: call.input.minutes_saved_per_week !== null ? minutes(call.input.minutes_saved_per_week) : current.minutesSavedPerWeek,
      };
      return { tools: tools.map((t) => (t.id === current.id ? next : t)), result: `Updated tool ${current.id}.`, isError: false };
    }
    case "remove_tool": {
      if (!tools.some((t) => t.id === call.input.id)) return fail(`No tool with id ${call.input.id}.`);
      return { tools: tools.filter((t) => t.id !== call.input.id), result: `Removed tool ${call.input.id}.`, isError: false };
    }
  }
}

/** What a tool still lacks before it says something useful. */
export function toolGaps(tool: ToolUse): string[] {
  const gaps: string[] = [];
  if (!tool.usedFor) gaps.push("what they use it for");
  if (tool.users === null) gaps.push("how many use it");
  if (!tool.value) gaps.push("what it gives them");
  return gaps;
}

/** For the interview state: the tools so far and what each still lacks. */
export function toolsState(tools: ToolUse[]): string {
  if (!tools.length) return "Tools:\n- none yet";
  return `Tools:\n${tools.map((t) => `- ${t.id} ${t.name}${toolGaps(t).length ? `, missing: ${toolGaps(t).join("; ")}` : ", complete"}`).join("\n")}`;
}

/** A tool as it may arrive from the browser: checked field by field, never trusted. */
export function asToolUse(raw: unknown): ToolUse | null {
  if (!isObject(raw)) return null;
  const id = str(raw.id);
  const name = str(raw.name);
  if (!id || !name || id.length > 40) return null;
  return {
    id,
    name: clean(name, 60),
    usedFor: str(raw.usedFor) ? clean(raw.usedFor as string, 160) : null,
    users: users(num(raw.users)),
    value: str(raw.value) ? clean(raw.value as string, 200) : null,
    minutesSavedPerWeek: minutes(num(raw.minutesSavedPerWeek)),
  };
}

export const asToolUses = (raw: unknown): ToolUse[] | null => {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > MAX_TOOLS) return null;
  const tools = raw.map(asToolUse);
  return tools.every((t): t is ToolUse => t !== null) ? tools : null;
};
