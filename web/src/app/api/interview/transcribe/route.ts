import { NextResponse, type NextRequest } from "next/server";
import { INTERVIEW_LANGUAGES } from "@/lib/interview/validate";
import { speechConfig, transcribe } from "@/lib/interview/speech";
import type { InterviewLanguage } from "@/lib/interview/types";
import { getPublicRound, PREVIEW_TOKEN } from "@/lib/mapping/public";
import { allowed, clientKey } from "@/lib/rate-limit";

// 60 seconds of 16-bit audio at 16 kHz, the longest clip we accept.
const MAX_BYTES = 44 + 60 * 16000 * 2;
const EXAMPLE: Record<string, string> = {
  da: "Jeg bruger meget tid på at skrive referater efter kundemøder.",
  en: "I spend a lot of time writing up notes after customer meetings.",
};

// A recording in, the words out. The audio only exists during this call and is never stored.
export async function POST(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const language = req.nextUrl.searchParams.get("language") ?? "";
  if (!INTERVIEW_LANGUAGES.has(language)) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  if (!allowed(`speech:${clientKey(req.headers)}`, 20, 60_000)) return NextResponse.json({ error: "busy" }, { status: 429 });

  const round = await getPublicRound(token);
  if (!round?.open) return NextResponse.json({ error: "closed" }, { status: 410 });

  // Refuse an oversized upload before reading it into memory.
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) return NextResponse.json({ error: "too long" }, { status: 413 });
  const wav = await req.arrayBuffer();
  if (!wav.byteLength || wav.byteLength > MAX_BYTES) return NextResponse.json({ error: "too long" }, { status: 413 });

  // The preview link is public, so it never runs a paid transcription: it gets example words,
  // as the turn and extract routes do. A real employee's answer is never made up.
  if (token === PREVIEW_TOKEN) return NextResponse.json({ text: EXAMPLE[language] ?? EXAMPLE.en, usedExample: true });
  const config = speechConfig();
  if (!config) return NextResponse.json({ error: "not set up" }, { status: 503 });

  try {
    return NextResponse.json({ text: await transcribe(wav, language as InterviewLanguage, config), usedExample: false });
  } catch (error) {
    console.error("[speech]", error instanceof Error ? error.message : "failed");
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
