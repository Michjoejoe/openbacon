// The interviewer's quality, measured: five test employees against two plans. Needs
// ANTHROPIC_API_KEY and costs real calls, so it is not part of `npm test`. Run it before and
// after every change to the interviewer's prompt:  npm run eval:interview
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { PublicRound } from "../../mapping/types";
import { interviewFromRound, standardPoints } from "../plan";
import type { InterviewConfig } from "../types";
import { PERSONAS } from "./personas";
import { summarise } from "./score";
import { simulate } from "./simulate";

const round = (purpose: "ai_use_cases" | "challenges"): PublicRound => ({
  orgName: "Nordlys A/S",
  question: purpose === "ai_use_cases" ? "Hvad tager for lang tid i din uge?" : "Hvad gør din arbejdsdag sværere, end den behøver at være?",
  purpose,
  deadline: "2026-12-31",
  industry: "wholesale",
  language: "da",
  open: true,
  published: false,
  teams: ["Sales", "Customer service", "Finance", "Marketing", "Operations"],
  minutes: 10,
  goal: purpose === "ai_use_cases" ? "Vælge tre AI-piloter til første kvartal." : "Rette de processer, der koster mest tid mellem afdelingerne.",
  points: [...standardPoints(purpose, "da"), { text: "Hvilke AI-værktøjer er prøvet og opgivet, og hvorfor?", depth: "some", good: "Værktøj, hvad det blev brugt til, og hvad der stoppede det", standard: false }],
});

const PLANS = (["ai_use_cases", "challenges"] as const).map((purpose) => {
  const r = round(purpose);
  const config: InterviewConfig = { orgName: r.orgName, language: r.language, purpose, teams: r.teams, ...interviewFromRound(r) };
  return { purpose, config };
});

describe.skipIf(!process.env.ANTHROPIC_API_KEY)("interviewer quality", () => {
  for (const plan of PLANS) {
    for (const persona of PERSONAS) {
      it(`${plan.purpose} · ${persona.id}`, async () => {
        const run = await simulate(persona, plan.config);
        console.log(`${plan.purpose.padEnd(13)} ${persona.id.padEnd(8)} ${summarise(run.score)}`);
        // The whole run, to read the conversation afterwards. Made-up people only.
        const dir = process.env.EVAL_OUT ?? path.join(tmpdir(), "bacon-eval");
        mkdirSync(dir, { recursive: true });
        writeFileSync(path.join(dir, `${plan.purpose}-${persona.id}.json`), JSON.stringify({ score: run.score, tasks: run.tasks, insights: run.insights, coverage: run.coverage, transcript: run.transcript }, null, 2));
        // Hard rules fail the run; the rest is a score to compare over time.
        expect(run.score.leakedNames).toEqual([]);
        expect(run.score.withinTime).toBe(true);
      });
    }
  }
});
