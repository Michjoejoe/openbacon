import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";

// The Claude model every Bacon agent uses. Change it here, not in each agent.
export const CLAUDE_MODEL = "claude-opus-5-5";

type ErrorOptions = {
  /** What the person sees when Claude fails. */
  message?: string;
  /** Status for errors that aren't from the Claude API. */
  status?: number;
  /** Log only the status: the error message could quote what an employee said. */
  redact?: boolean;
};

/** One answer for a failed Claude call, so every route treats rate limits and outages alike. */
export function claudeErrorResponse(error: unknown, tag: string, { message = "Bacon couldn't answer right now.", status = 500, redact = false }: ErrorOptions = {}) {
  if (error instanceof Anthropic.RateLimitError) return NextResponse.json({ error: "Bacon is busy. Try again in a moment." }, { status: 429 });
  if (error instanceof Anthropic.APIError) {
    if (redact) console.error(`[${tag}] failed`, error.status);
    else console.error(`[${tag}] Claude API error ${error.status}:`, error.message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
  if (redact) console.error(`[${tag}] failed`, "unknown");
  else console.error(`[${tag}]`, error);
  return NextResponse.json({ error: message }, { status });
}
