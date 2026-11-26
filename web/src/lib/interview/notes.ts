// What the interviewer keeps besides cards and tools: which of the round's points it has covered,
// and insights that are not a task (a blocker, an idea, a pattern, a short quote without names).
// Pure functions, shared by the agent, the example conversation and the browser.

export type InsightKind = "blocker" | "idea" | "pattern" | "quote";
export const INSIGHT_KINDS: InsightKind[] = ["blocker", "idea", "pattern", "quote"];
export type Insight = { id: string; kind: InsightKind; text: string; point: number | null };
export type Coverage = Record<string, "partial" | "complete">;

export const MAX_INSIGHTS = 12;
export const MAX_POINT = 8;

export type NoteCall =
  | { name: "cover_point"; input: { point: number; status: "partial" | "complete" } }
  | { name: "note_insight"; input: { kind: InsightKind; text: string; point: number | null } }
  | { name: "remove_insight"; input: { id: string } };

export const NOTE_CALLS = new Set(["cover_point", "note_insight", "remove_insight"]);

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isKind = (v: unknown): v is InsightKind => typeof v === "string" && (INSIGHT_KINDS as string[]).includes(v);
const pointOf = (v: unknown, points: number) => (typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= Math.min(points, MAX_POINT) ? v : null);
const clean = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max);

/** Validates a raw call from the model against the number of points in the plan. */
export function parseNoteCall(name: string, raw: unknown, points: number): NoteCall | null {
  if (!isObject(raw)) return null;
  switch (name) {
    case "cover_point": {
      const point = pointOf(raw.point, points);
      const status = raw.status === "partial" || raw.status === "complete" ? raw.status : null;
      return point && status ? { name, input: { point, status } } : null;
    }
    case "note_insight": {
      const text = typeof raw.text === "string" ? clean(raw.text, 200) : "";
      return isKind(raw.kind) && text ? { name, input: { kind: raw.kind, text, point: pointOf(raw.point, points) } } : null;
    }
    case "remove_insight":
      return typeof raw.id === "string" && raw.id ? { name, input: { id: raw.id } } : null;
    default:
      return null;
  }
}

export type NoteState = { insights: Insight[]; coverage: Coverage };

export function applyNoteCall(state: NoteState, call: NoteCall, newId: () => string): NoteState & { result: string; isError: boolean } {
  switch (call.name) {
    case "cover_point": {
      // Complete stays complete: a later partial mention doesn't undo it.
      const was = state.coverage[call.input.point];
      const status = was === "complete" ? "complete" : call.input.status;
      return { ...state, coverage: { ...state.coverage, [call.input.point]: status }, result: `Point ${call.input.point} is ${status}.`, isError: false };
    }
    case "note_insight": {
      if (state.insights.length >= MAX_INSIGHTS) return { ...state, result: `There are already ${MAX_INSIGHTS} insights. Keep only the strongest.`, isError: true };
      if (state.insights.some((i) => i.text.toLowerCase() === call.input.text.toLowerCase())) return { ...state, result: "That insight is already noted.", isError: true };
      const insight: Insight = { id: newId(), ...call.input };
      return { ...state, insights: [...state.insights, insight], result: `Noted insight ${insight.id}.`, isError: false };
    }
    case "remove_insight": {
      if (!state.insights.some((i) => i.id === call.input.id)) return { ...state, result: `No insight with id ${call.input.id}.`, isError: true };
      return { ...state, insights: state.insights.filter((i) => i.id !== call.input.id), result: `Removed insight ${call.input.id}.`, isError: false };
    }
  }
}

/** Insights as they may arrive from the browser: checked one by one, never trusted. */
export function asInsights(raw: unknown): Insight[] | null {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > MAX_INSIGHTS) return null;
  const out: Insight[] = [];
  for (const r of raw) {
    if (!isObject(r) || typeof r.id !== "string" || r.id.length > 40 || !isKind(r.kind) || typeof r.text !== "string" || !r.text.trim()) return null;
    out.push({ id: r.id, kind: r.kind, text: clean(r.text, 200), point: pointOf(r.point, MAX_POINT) });
  }
  return out;
}

/** Coverage as it may arrive from the browser. Unknown keys and states are dropped. */
export function asCoverage(raw: unknown): Coverage {
  if (!isObject(raw)) return {};
  const out: Coverage = {};
  for (const [k, v] of Object.entries(raw)) if (/^[1-8]$/.test(k) && (v === "partial" || v === "complete")) out[k] = v;
  return out;
}
