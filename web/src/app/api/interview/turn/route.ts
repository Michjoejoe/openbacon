import { NextResponse, type NextRequest } from "next/server";
import { claudeErrorResponse } from "@/lib/claude";
import { INTERVIEW_LANGUAGES } from "@/lib/interview/validate";
import { runTurn } from "@/lib/interview/agent";
import { exampleTurn } from "@/lib/interview/example";
import { interviewFromRound } from "@/lib/interview/plan";
import { isPurpose } from "@/lib/interview/purposes";
import type { InterviewConfig, ProgrammeInterview, TurnRequest } from "@/lib/interview/types";
import { isStage } from "@/lib/interview/profiles";
import { getPublicRound, PREVIEW_TOKEN } from "@/lib/mapping/public";
import { asCoverage, asInsights } from "@/lib/interview/notes";
import { asToolUses } from "@/lib/interview/tool-use";
import { allowed, clientKey } from "@/lib/rate-limit";
import { adminMember } from "@/lib/auth/member";
import { createClient } from "@/lib/supabase/server";

const MAX_TEXT = 2000;
const MAX_MESSAGES = 120;
// Each turn sends the history to Claude, so its size is its cost. A full interview stays far
// below these; a forged history that tries to use Bacon as a free Claude proxy does not.
const MAX_BLOCK_TEXT = 4000;
const MAX_HISTORY_CHARS = 100_000;
const MAX_TASKS = 40;
// The whole request, history included. A full interview stays far below this.
const MAX_BODY_BYTES = 300_000;
const BLOCK_TYPES = new Set(["text", "tool_use", "tool_result"]);

function parseConfig(raw: unknown): InterviewConfig | null {
  if (typeof raw !== "object" || raw === null) return null;
  const c = raw as Record<string, unknown>;
  const questions = Array.isArray(c.questions) ? c.questions.filter((q): q is string => typeof q === "string" && !!q.trim()).slice(0, 8) : [];
  if (typeof c.orgName !== "string" || !INTERVIEW_LANGUAGES.has(c.language as string) || questions.length === 0) return null;
  return {
    orgName: c.orgName.slice(0, 120),
    language: c.language as InterviewConfig["language"],
    intro: typeof c.intro === "string" ? c.intro.slice(0, 280) : "",
    questions: questions.map((q) => q.slice(0, 300)),
    minutes: c.minutes === 5 || c.minutes === 10 || c.minutes === 20 ? c.minutes : 15,
    team: typeof c.team === "string" ? c.team.slice(0, 60) : null,
    // Only trusted for the preview; a real round's purpose comes from the database.
    purpose: isPurpose(c.purpose) ? c.purpose : undefined,
  };
}

/** The programme part as the database sent it, checked again before it reaches the prompt. */
function programmeFrom(raw: ProgrammeInterview): ProgrammeInterview | undefined {
  const stage: unknown = raw.stage;
  if (!isStage(stage) || typeof raw.profileId !== "string" || typeof raw.profileVersion !== "number") return undefined;
  return {
    profileId: raw.profileId,
    profileVersion: raw.profileVersion,
    stage,
    context: typeof raw.context === "string" ? raw.context.slice(0, 600) : null,
    respondentMode: raw.respondentMode === "ambassador" ? "ambassador" : "employees",
    baselineCards: Array.isArray(raw.baselineCards)
      ? raw.baselineCards.slice(0, 12).map((c) => ({ title: String(c.title).slice(0, 80), minutesPerWeek: Number(c.minutesPerWeek) || 0, isFocus: c.isFocus === true }))
      : [],
    baselineTools: Array.isArray(raw.baselineTools)
      ? raw.baselineTools.slice(0, 12).map((t) => ({ name: String(t.name).slice(0, 60), usedFor: typeof t.usedFor === "string" ? t.usedFor.slice(0, 160) : null }))
      : [],
  };
}

/** Only plain chat turns and Bacon's own tool calls may come back from the browser. */
function validMessages(messages: unknown[]): boolean {
  return messages.every((m) => {
    if (typeof m !== "object" || m === null) return false;
    const { role, content } = m as { role?: unknown; content?: unknown };
    if (role !== "user" && role !== "assistant") return false;
    if (typeof content === "string") return content.length <= MAX_BLOCK_TEXT;
    return (
      Array.isArray(content) &&
      content.every((b) => {
        if (typeof b !== "object" || b === null || !BLOCK_TYPES.has((b as { type?: string }).type ?? "")) return false;
        return JSON.stringify(b).length <= MAX_BLOCK_TEXT * 2;
      })
    );
  });
}

// One conversational turn: the employee's message in, Bacon's reply and the updated week map out.
export async function POST(req: NextRequest) {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "The conversation is too long" }, { status: 413 });
  }
  let body: Partial<TurnRequest> & { token?: unknown };
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY_BYTES) return NextResponse.json({ error: "The conversation is too long" }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const config = parseConfig(body.config);
  const userText = typeof body.userText === "string" ? body.userText.trim() : "";
  if (!config || !userText || !Array.isArray(body.messages) || !Array.isArray(body.tasks)) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!validMessages(body.messages)) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  if (userText.length > MAX_TEXT || body.messages.length > MAX_MESSAGES || body.tasks.length > MAX_TASKS || JSON.stringify(body.messages).length > MAX_HISTORY_CHARS) {
    return NextResponse.json({ error: "The conversation is too long" }, { status: 413 });
  }

  // Each turn costs money, so it only runs for an open round, and never for the public preview.
  if (typeof body.token !== "string") return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  if (!allowed(`turn:${clientKey(req.headers)}`, 20, 60_000)) {
    return NextResponse.json({ error: "Bacon is busy. Try again in a moment." }, { status: 429 });
  }
  const round = await getPublicRound(body.token);
  if (!round?.open) return NextResponse.json({ error: "This link is closed." }, { status: 410 });

  // What reaches the prompt comes from the round, not the browser: the organisation, its
  // language and Bacon's own questions. Only a department that belongs to this round is kept.
  const team = config.team && round.teams.includes(config.team) ? config.team : null;
  const serverConfig: InterviewConfig =
    body.token === PREVIEW_TOKEN
      ? { ...config, team, purpose: config.purpose ?? round.purpose, teams: round.teams }
      : {
          orgName: round.orgName,
          language: round.language,
          // Standard points, the AI lead's focus points, the length and any baseline, from the round.
          ...interviewFromRound(round),
          team,
          purpose: round.purpose,
          teams: round.teams,
          // A programme stage: what to do now and the case context, from the programme's locked config.
          ...(round.programme ? { programme: programmeFrom(round.programme) } : {}),
        };
  const tools = asToolUses(body.tools);
  const insights = asInsights(body.insights);
  if (!tools || !insights) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const request: TurnRequest = { config: serverConfig, userText, messages: body.messages, tasks: body.tasks, tools, insights, coverage: asCoverage(body.coverage) };

  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json(exampleTurn(request));
  if (body.token === PREVIEW_TOKEN) {
    // The preview talks with the real Bacon only for a signed-in admin (or locally without a
    // database), and at most 30 turns an hour per organisation. Everyone else gets the example.
    const supabase = await createClient();
    const admin = supabase ? await adminMember() : null;
    const who = admin?.orgId ?? (supabase ? null : "local");
    if (!who || !allowed(`preview:${who}`, 30, 60 * 60_000)) return NextResponse.json(exampleTurn(request));
    // The plan comes from the round as the server knows it; only the purpose and length the
    // AI lead is trying come from the browser.
    const purpose = config.purpose ?? round.purpose;
    const plan = interviewFromRound({ ...round, minutes: config.minutes }, purpose);
    request.config = { orgName: round.orgName, language: round.language, ...plan, team, purpose, teams: round.teams };
  }

  try {
    return NextResponse.json(await runTurn(request));
  } catch (error) {
    return claudeErrorResponse(error, "interview");
  }
}
