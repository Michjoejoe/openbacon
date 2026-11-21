import { NextResponse, type NextRequest } from "next/server";
import { claudeErrorResponse } from "@/lib/claude";
import { INTERVIEW_LANGUAGES } from "@/lib/interview/validate";
import { runTurn } from "@/lib/interview/agent";
import { exampleTurn } from "@/lib/interview/example";
import { DEFAULT_INTERVIEW, localise } from "@/lib/interview/defaults";
import { INTROS, isPurpose, THEMES } from "@/lib/interview/purposes";
import type { InterviewConfig, TurnRequest } from "@/lib/interview/types";
import { getPublicRound, PREVIEW_TOKEN } from "@/lib/mapping/public";
import { allowed, clientKey } from "@/lib/rate-limit";

const MAX_TEXT = 2000;
const MAX_MESSAGES = 120;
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

/** Only plain chat turns and Bacon's own tool calls may come back from the browser. */
function validMessages(messages: unknown[]): boolean {
  return messages.every((m) => {
    if (typeof m !== "object" || m === null) return false;
    const { role, content } = m as { role?: unknown; content?: unknown };
    if (role !== "user" && role !== "assistant") return false;
    if (typeof content === "string") return true;
    return Array.isArray(content) && content.every((b) => typeof b === "object" && b !== null && BLOCK_TYPES.has((b as { type?: string }).type ?? ""));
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
  if (userText.length > MAX_TEXT || body.messages.length > MAX_MESSAGES) {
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
          intro: localise(round.language, INTROS[round.purpose]),
          questions: THEMES[round.purpose].map((q) => localise(round.language, q)),
          minutes: DEFAULT_INTERVIEW.minutes,
          team,
          purpose: round.purpose,
          teams: round.teams,
        };
  const request: TurnRequest = { config: serverConfig, userText, messages: body.messages, tasks: body.tasks };

  if (!process.env.ANTHROPIC_API_KEY || body.token === PREVIEW_TOKEN) {
    return NextResponse.json(exampleTurn(request));
  }

  try {
    return NextResponse.json(await runTurn(request));
  } catch (error) {
    return claudeErrorResponse(error, "interview");
  }
}
