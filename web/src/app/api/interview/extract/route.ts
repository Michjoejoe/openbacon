import { NextResponse, type NextRequest } from "next/server";
import { claudeErrorResponse } from "@/lib/claude";
import { extractTasks } from "@/lib/interview/agent";
import { exampleExtract } from "@/lib/interview/example";
import { getPublicRound, PREVIEW_TOKEN } from "@/lib/mapping/public";
import { allowed, clientKey } from "@/lib/rate-limit";

const MAX_TEXT = 30000;

// An employee's own words in, cards out. The text is only used for this call and never stored.
export async function POST(req: NextRequest) {
  let body: { token?: unknown; team?: unknown; text?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const { token, team, text } = body;
  if (typeof token !== "string" || typeof team !== "string" || typeof text !== "string" || !text.trim()) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (text.length > MAX_TEXT) return NextResponse.json({ error: "That's too long. Keep it under 30,000 characters." }, { status: 413 });
  if (!allowed(`extract:${clientKey(req.headers)}`, 10, 60_000)) {
    return NextResponse.json({ error: "Bacon is busy. Try again in a moment." }, { status: 429 });
  }

  const round = await getPublicRound(token);
  if (!round?.open || !round.teams.includes(team)) return NextResponse.json({ error: "This link is closed." }, { status: 410 });

  if (!process.env.ANTHROPIC_API_KEY || token === PREVIEW_TOKEN) return NextResponse.json({ tasks: exampleExtract(text), usedExample: true });

  try {
    return NextResponse.json({ tasks: await extractTasks({ text: text.trim(), orgName: round.orgName, team, purpose: round.purpose, teams: round.teams }), usedExample: false });
  } catch (error) {
    // Only the status is logged: the error could quote the employee's text.
    return claudeErrorResponse(error, "extract", { message: "Bacon couldn't read that right now.", status: 502, redact: true });
  }
}
