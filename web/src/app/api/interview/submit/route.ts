import { NextResponse, type NextRequest } from "next/server";
import { MAX_TASKS } from "@/lib/interview/week-map";
import { submitCards } from "@/lib/mapping/public";
import { isCard } from "@/lib/interview/validate";
import { asCoverage, asInsights } from "@/lib/interview/notes";
import { asToolUses } from "@/lib/interview/tool-use";
import { allowed, clientKey } from "@/lib/rate-limit";

// Saves the cards an employee approved, under their department. Nothing about the person.
export async function POST(req: NextRequest) {
  let body: { token?: unknown; team?: unknown; cards?: unknown; mode?: unknown; tools?: unknown; insights?: unknown; coverage?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const { token, team, cards } = body;
  if (typeof token !== "string" || typeof team !== "string" || !Array.isArray(cards) || !cards.length || cards.length > MAX_TASKS || !cards.every(isCard)) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const tools = asToolUses(body.tools);
  const insights = asInsights(body.insights);
  if (!tools || !insights) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  if (!allowed(`submit:${clientKey(req.headers)}`, 10, 60_000)) {
    return NextResponse.json({ error: "Bacon is busy. Try again in a moment." }, { status: 429 });
  }

  const result = await submitCards(token, team, cards, body.mode === "interview" ? "interview" : "quick", tools, { insights, coverage: asCoverage(body.coverage) });
  if (result === "limited") return NextResponse.json({ error: "Bacon is busy. Try again in a moment." }, { status: 429 });
  if (!result) return NextResponse.json({ error: "This link is closed." }, { status: 410 });
  return NextResponse.json(result);
}
