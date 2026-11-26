"use server";

import { getAccount } from "@/lib/account";
import { isAdmin } from "@/lib/auth/guard";
import { adminMember } from "@/lib/auth/member";
import { PERSONAS, QUICK_PERSONAS } from "@/lib/interview/eval/personas";
import type { Score } from "@/lib/interview/eval/score";
import { simulate } from "@/lib/interview/eval/simulate";
import { cleanPlan, interviewFromRound } from "@/lib/interview/plan";
import { purposeOr } from "@/lib/interview/purposes";
import type { InterviewLanguage } from "@/lib/interview/types";
import { allowed } from "@/lib/rate-limit";

export type TestResult = {
  persona: string;
  score: Score;
  cards: { title: string; minutesPerWeek: number }[];
  insights: string[];
  transcript: { from: "bacon" | "employee"; text: string }[];
};

/**
 * Runs the plan the AI lead is setting up against three test employees that Claude plays, and
 * returns what each conversation produced. Real Claude calls, so admins only, with a key, and at
 * most three runs an hour per organisation. Nothing is saved.
 */
export async function testPlan(raw: { purpose: unknown; question: unknown; plan: unknown; teams: string[] }): Promise<TestResult[] | null> {
  if (!process.env.ANTHROPIC_API_KEY || !(await isAdmin())) return null;
  const account = await getAccount();
  const who = (await adminMember())?.orgId ?? "local";
  if (!allowed(`test-plan:${who}`, 3, 60 * 60_000)) return null;

  const language = (account?.org.locale ?? "en") as InterviewLanguage;
  const purpose = purposeOr(raw.purpose);
  const plan = cleanPlan(raw.plan, purpose, language);
  const teams = raw.teams.filter((t) => typeof t === "string").slice(0, 30).map((t) => t.slice(0, 80));
  const config = {
    orgName: account?.org.name ?? "",
    language,
    purpose,
    teams,
    ...interviewFromRound({ orgName: account?.org.name ?? "", question: typeof raw.question === "string" ? raw.question.slice(0, 200) : "", purpose, deadline: "", industry: null, language, open: true, published: false, teams, ...plan }),
  };

  const personas = PERSONAS.filter((p) => QUICK_PERSONAS.includes(p.id));
  const runs = await Promise.all(personas.map((p) => simulate(p, { ...config, teams: [...new Set([...teams, p.team])] }).catch(() => null)));
  return runs.flatMap((run, i) =>
    run
      ? [{
          persona: language === "da" ? personas[i].name.da : personas[i].name.en,
          score: run.score,
          cards: run.tasks.map((t) => ({ title: t.title, minutesPerWeek: t.minutesPerWeek })),
          insights: run.insights.map((x) => x.text),
          transcript: run.transcript,
        }]
      : [],
  );
}
