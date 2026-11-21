import "server-only";
import type { InterviewLanguage } from "./types";

// Speech to text with ElevenLabs Scribe v2. Only the words come back: audio event tags are off and
// dropped again here, so nothing describes tone or voice (AI Act art. 5).
// Temporary: this is ElevenLabs' normal API, so audio can leave the EU and may be kept. With the
// Enterprise key, use https://api.eu.residency.elevenlabs.io and add ?enable_logging=false.

const URL_STT = "https://api.elevenlabs.io/v1/speech-to-text";
const MODEL = "scribe_v2";

export type SpeechConfig = { key: string };

/** Null without a key, and the mic then stays hidden on real links. */
export function speechConfig(env: Record<string, string | undefined> = process.env): SpeechConfig | null {
  const key = env.ELEVENLABS_API_KEY;
  return key ? { key } : null;
}

type ScribeWord = { text?: string; type?: string };

export async function transcribe(wav: ArrayBuffer, language: InterviewLanguage, config: SpeechConfig, send = fetch) {
  const form = new FormData();
  form.set("file", new Blob([wav], { type: "audio/wav" }), "answer.wav");
  form.set("model_id", MODEL);
  form.set("language_code", language);
  form.set("tag_audio_events", "false");
  form.set("diarize", "false");

  const res = await send(URL_STT, { method: "POST", headers: { "xi-api-key": config.key }, body: form });
  if (!res.ok) throw new Error(`Speech service answered ${res.status}`);
  const data = (await res.json()) as { text?: string; words?: ScribeWord[] };
  if (!data.words) return (data.text ?? "").trim();
  return data.words
    .filter((w) => w.type !== "audio_event")
    .map((w) => w.text ?? "")
    .join("")
    .trim();
}
