import type { UiLocale } from "./i18n/locales";
import { messagesFor } from "./i18n/messages";
import { modelById, USD_TO_DKK, type ModelId } from "./models";
import type { RiskClass } from "./types";
import { escapeHtml } from "./views";

// The template every use case follows. Bacon fills it in; the AI lead reads, edits and
// confirms one section at a time. Short on purpose: six sections, a few fields each.

export const WORKING_WEEKS = 46;

export type Brief = {
  pain: { who: string; task: string; hoursPerWeek: number; people: number; whyManual: string; quote: string };
  fix: { summary: string; steps: string; humanCheck: string; mustNotTouch: string };
  build: { builder: string; systems: string; model: ModelId; dataLocation: string; buildDays: number };
  cost: {
    runsPerMonth: number;
    inputTokens: number;
    outputTokens: number;
    // Only used when the model is "Other model".
    customInputUsd: number;
    customOutputUsd: number;
    otherMonthlyDkk: number;
    hourlyCostDkk: number;
    hoursSavedShare: number; // 0-100: how much of the time the fix takes away
  };
  risk: { riskClass: RiskClass; personalData: "yes" | "no"; disclosure: string };
  pilot: { start: string; evaluate: string; successMetric: string; result: string };
};

export type SectionId = keyof Brief;

export const SECTION_IDS: SectionId[] = ["pain", "fix", "build", "cost", "risk", "pilot"];

export const sectionTitle = (id: SectionId, locale: UiLocale) => messagesFor(locale).ideas.brief.sections[id];

/** English section titles. Prefer sectionTitle(id, locale). */
export const SECTION_TITLES: Record<SectionId, string> = messagesFor("en").ideas.brief.sections;

/* Maths ---------------------------------------------------------------------- */

export function modelCostPerRunUsd(cost: Brief["cost"], model: ModelId) {
  const m = modelById(model);
  const inPrice = model === "other" ? cost.customInputUsd : (m.inputUsd ?? 0);
  const outPrice = model === "other" ? cost.customOutputUsd : (m.outputUsd ?? 0);
  return (cost.inputTokens * inPrice + cost.outputTokens * outPrice) / 1_000_000;
}

export function economics(brief: Pick<Brief, "pain" | "cost" | "build">) {
  const { pain, cost, build } = brief;
  const modelDkkPerMonth = modelCostPerRunUsd(cost, build.model) * cost.runsPerMonth * USD_TO_DKK;
  const totalDkkPerMonth = modelDkkPerMonth + cost.otherMonthlyDkk;
  const hoursSavedPerYear = pain.hoursPerWeek * WORKING_WEEKS * (cost.hoursSavedShare / 100);
  const valueDkkPerYear = hoursSavedPerYear * cost.hourlyCostDkk;
  const netDkkPerYear = valueDkkPerYear - totalDkkPerMonth * 12;
  // Build effort in days of 7.5 hours at the same hourly cost.
  const buildDkk = build.buildDays * 7.5 * cost.hourlyCostDkk;
  const monthlyNet = valueDkkPerYear / 12 - totalDkkPerMonth;
  const paybackMonths = monthlyNet > 0 ? buildDkk / monthlyNet : null;
  return { modelDkkPerMonth, totalDkkPerMonth, hoursSavedPerYear, valueDkkPerYear, netDkkPerYear, buildDkk, paybackMonths };
}

/** Rounds to a sensible number of significant digits for estimates. */
export function roundEstimate(n: number) {
  if (n < 10) return Math.round(n * 10) / 10;
  if (n < 1000) return Math.round(n);
  return Math.round(n / 100) * 100;
}

/* Editing ------------------------------------------------------------------- */

export type FieldType = "text" | "textarea" | "number" | "select" | "date";

export type FieldDef = {
  key: string;
  label: string;
  type: FieldType;
  hint?: string;
  options?: { value: string; label: string }[];
  suffix?: string;
  // Only show this field when another field has a given value.
  showIf?: { key: string; value: string };
};

// Stored values: the brief keeps these exact strings. Show them with builderLabel / dataLocationLabel.
export const BUILDERS = ["Claude or ChatGPT project", "Power Automate", "Copilot Studio", "n8n", "Make", "Lovable", "Claude Code", "Bought tool"];
export const DATA_LOCATIONS = ["EU", "EU (Microsoft 365)", "Outside the EU"];

export const builderLabel = (builder: string, locale: UiLocale) => messagesFor(locale).ideas.brief.builders[builder] ?? builder;
export const dataLocationLabel = (location: string, locale: UiLocale) => messagesFor(locale).ideas.brief.dataLocations[location] ?? location;

type FieldShape = Pick<FieldDef, "key" | "type" | "showIf"> & { options?: string[] };

// The form for each section. Labels, hints, suffixes and option labels come from the dictionary.
const SECTION_SHAPES: Record<SectionId, FieldShape[]> = {
  pain: [
    { key: "who", type: "text" },
    { key: "task", type: "textarea" },
    { key: "hoursPerWeek", type: "number" },
    { key: "people", type: "number" },
    { key: "whyManual", type: "textarea" },
    { key: "quote", type: "textarea" },
  ],
  fix: [
    { key: "summary", type: "textarea" },
    { key: "steps", type: "textarea" },
    { key: "humanCheck", type: "text" },
    { key: "mustNotTouch", type: "text" },
  ],
  build: [
    { key: "builder", type: "select", options: BUILDERS },
    { key: "systems", type: "text" },
    { key: "model", type: "select" },
    { key: "dataLocation", type: "select", options: DATA_LOCATIONS },
    { key: "buildDays", type: "number" },
  ],
  cost: [
    { key: "runsPerMonth", type: "number" },
    { key: "inputTokens", type: "number" },
    { key: "outputTokens", type: "number" },
    { key: "customInputUsd", type: "number", showIf: { key: "model", value: "other" } },
    { key: "customOutputUsd", type: "number", showIf: { key: "model", value: "other" } },
    { key: "otherMonthlyDkk", type: "number" },
    { key: "hoursSavedShare", type: "number" },
    { key: "hourlyCostDkk", type: "number" },
  ],
  risk: [
    { key: "riskClass", type: "select", options: ["minimal", "art50", "high_risk", "prohibited"] },
    { key: "personalData", type: "select", options: ["yes", "no"] },
    { key: "disclosure", type: "text" },
  ],
  pilot: [
    { key: "start", type: "date" },
    { key: "evaluate", type: "date" },
    { key: "successMetric", type: "text" },
    { key: "result", type: "textarea" },
  ],
};

/** The fields of one section, with labels in the reader's language. Values stay as stored. */
export function sectionFields(id: SectionId, locale: UiLocale): FieldDef[] {
  const t = messagesFor(locale);
  const optionLabel = (key: string, value: string) => {
    if (key === "builder") return builderLabel(value, locale);
    if (key === "dataLocation") return dataLocationLabel(value, locale);
    if (key === "riskClass") return t.risk[value as RiskClass];
    if (key === "personalData") return value === "yes" ? t.ideas.brief.yes : t.ideas.brief.no;
    return value;
  };
  return SECTION_SHAPES[id].map(({ options, ...shape }) => {
    const text = t.ideas.brief.fields[shape.key] ?? { label: shape.key };
    return {
      ...shape,
      label: text.label,
      ...(text.hint ? { hint: text.hint } : {}),
      ...(text.suffix ? { suffix: text.suffix } : {}),
      ...(options ? { options: options.map((value) => ({ value, label: optionLabel(shape.key, value) })) } : {}),
    };
  });
}

/* Checking a draft ------------------------------------------------------------ */

const MODEL_IDS: ModelId[] = ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5", "licence", "other"];
const RISK_CLASSES: RiskClass[] = ["prohibited", "high_risk", "art50", "minimal"];

const obj = (v: unknown): Record<string, unknown> => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[ \t]+/g, " ").trim().slice(0, max) : "");
const num = (v: unknown, min: number, max: number, fallback: number) => {
  const n = typeof v === "number" && Number.isFinite(v) ? v : fallback;
  return Math.min(max, Math.max(min, n));
};
const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T): T => (options.includes(v as T) ? (v as T) : fallback);

/**
 * Whatever a model drafted, this is what a brief may contain: known options, sane numbers and
 * short texts. Used on Bacon's draft and on every edit the AI lead saves.
 */
export function normalizeBrief(raw: unknown): Brief {
  const r = obj(raw);
  const pain = obj(r.pain);
  const fix = obj(r.fix);
  const build = obj(r.build);
  const cost = obj(r.cost);
  const risk = obj(r.risk);
  const pilot = obj(r.pilot);
  return {
    pain: {
      who: text(pain.who, 120),
      task: text(pain.task, 400),
      hoursPerWeek: Math.round(num(pain.hoursPerWeek, 0, 400, 0) * 2) / 2,
      people: Math.round(num(pain.people, 1, 5000, 1)),
      whyManual: text(pain.whyManual, 400),
      // Only what the AI lead writes themselves: Bacon doesn't keep what people said.
      quote: text(pain.quote, 300),
    },
    fix: {
      summary: text(fix.summary, 240),
      steps: text(fix.steps, 800),
      humanCheck: text(fix.humanCheck, 160),
      mustNotTouch: text(fix.mustNotTouch, 200),
    },
    build: {
      builder: oneOf(build.builder, BUILDERS, BUILDERS[0]),
      systems: text(build.systems, 200),
      model: oneOf(build.model, MODEL_IDS, "claude-sonnet-5-5"),
      dataLocation: oneOf(build.dataLocation, DATA_LOCATIONS, "EU"),
      buildDays: Math.round(num(build.buildDays, 0.5, 60, 3) * 2) / 2,
    },
    cost: {
      runsPerMonth: Math.round(num(cost.runsPerMonth, 0, 100_000, 0)),
      inputTokens: Math.round(num(cost.inputTokens, 0, 500_000, 0)),
      outputTokens: Math.round(num(cost.outputTokens, 0, 100_000, 0)),
      customInputUsd: 0,
      customOutputUsd: 0,
      otherMonthlyDkk: Math.round(num(cost.otherMonthlyDkk, 0, 100_000, 0)),
      hourlyCostDkk: Math.round(num(cost.hourlyCostDkk, 200, 1500, 400)),
      hoursSavedShare: Math.round(num(cost.hoursSavedShare, 0, 90, 40)),
    },
    risk: {
      riskClass: oneOf(risk.riskClass, RISK_CLASSES, "minimal"),
      personalData: oneOf(risk.personalData, ["yes", "no"] as const, "no"),
      disclosure: text(risk.disclosure, 200),
    },
    pilot: {
      start: /^\d{4}-\d{2}-\d{2}$/.test(text(pilot.start, 10)) ? text(pilot.start, 10) : "",
      evaluate: /^\d{4}-\d{2}-\d{2}$/.test(text(pilot.evaluate, 10)) ? text(pilot.evaluate, 10) : "",
      successMetric: text(pilot.successMetric, 200),
      result: text(pilot.result, 600),
    },
  };
}

/* Sharing --------------------------------------------------------------------- */

/** A short summary of a use case that pastes well into an email or Teams. */
export function briefEmail(title: string, status: string, brief: Brief, link: string, dkk: (n: number) => string, locale: UiLocale = "en") {
  const e = economics(brief);
  const t = messagesFor(locale).ideas.brief;
  const lines: [string, string][] = [
    [t.sections.pain, t.email.problem(brief.pain.task, brief.pain.who, brief.pain.hoursPerWeek)],
    [t.sections.fix, brief.fix.summary],
    [t.sections.build, t.email.builtWith(builderLabel(brief.build.builder, locale), modelById(brief.build.model).name, dataLocationLabel(brief.build.dataLocation, locale))],
    [t.sections.cost, t.email.cost(dkk(roundEstimate(e.totalDkkPerMonth)), dkk(roundEstimate(e.valueDkkPerYear)))],
    [t.fields.successMetric.label, brief.pilot.successMetric],
  ];
  const html = `<div style="font-family:Arial,sans-serif;color:#111">
<p style="margin:0 0 2px;font:700 18px Arial,sans-serif">${escapeHtml(title)}</p>
<p style="margin:0 0 12px;font:13px Arial,sans-serif;color:#4A4A46">${escapeHtml(status)}</p>
<table style="border-collapse:collapse">${lines
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 16px 6px 0;font:600 14px Arial,sans-serif;vertical-align:top;white-space:nowrap">${escapeHtml(k)}</td><td style="padding:6px 0;font:14px Arial,sans-serif">${escapeHtml(v)}</td></tr>`,
    )
    .join("")}</table>
<p style="margin:12px 0 0;font:13px Arial,sans-serif"><a href="${escapeHtml(link)}" style="color:#111">${escapeHtml(t.email.openFull)}</a></p>
</div>`;
  const text = [title, status, "", ...lines.map(([k, v]) => `${k}: ${v}`), "", `${t.email.fullUseCase}: ${link}`].join("\n");
  return { html, text };
}
