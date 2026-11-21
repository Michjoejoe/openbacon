import { describe, expect, it } from "vitest";
import { encodeWav } from "./audio";
import { speechConfig, transcribe } from "./speech";

const reply = (body: unknown, ok = true) => (async () => ({ ok, status: ok ? 200 : 500, json: async () => body })) as unknown as typeof fetch;
const config = speechConfig({ ELEVENLABS_API_KEY: "k" })!;

describe("speechConfig", () => {
  it("is on with a key", () => {
    expect(speechConfig({ ELEVENLABS_API_KEY: "k" })?.key).toBe("k");
  });

  it("is off without a key", () => {
    expect(speechConfig({})).toBeNull();
  });
});

describe("transcribe", () => {
  it("asks for Scribe v2 in the right language, with audio tags off", async () => {
    let called = "";
    let form = new FormData();
    const send = (async (url: string, init: RequestInit) => {
      called = url;
      form = init.body as FormData;
      return { ok: true, status: 200, json: async () => ({ text: "Jeg skriver referater." }) };
    }) as unknown as typeof fetch;
    expect(await transcribe(new ArrayBuffer(4), "da", config, send)).toBe("Jeg skriver referater.");
    expect(new URL(called).host).toBe("api.elevenlabs.io");
    expect(form.get("model_id")).toBe("scribe_v2");
    expect(form.get("language_code")).toBe("da");
    expect(form.get("tag_audio_events")).toBe("false");
  });

  it("drops audio events, so nothing about how someone sounds gets through", async () => {
    const words = [
      { text: "Jeg", type: "word" },
      { text: " ", type: "spacing" },
      { text: "(griner)", type: "audio_event" },
      { text: "skriver", type: "word" },
    ];
    expect(await transcribe(new ArrayBuffer(4), "da", config, reply({ text: "Jeg (griner) skriver", words }))).toBe("Jeg skriver");
  });

  it("returns nothing when no speech was heard", async () => {
    expect(await transcribe(new ArrayBuffer(4), "en", config, reply({ text: "", words: [] }))).toBe("");
  });

  it("throws when the service fails", async () => {
    await expect(transcribe(new ArrayBuffer(4), "en", config, reply({}, false))).rejects.toThrow("500");
  });
});

describe("encodeWav", () => {
  it("writes a 16 kHz mono PCM header", () => {
    const wav = encodeWav(new Float32Array([0, 1, -1]));
    const view = new DataView(wav);
    expect(wav.byteLength).toBe(44 + 6);
    expect(String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3))).toBe("RIFF");
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getInt16(46, true)).toBe(0x7fff);
    expect(view.getInt16(48, true)).toBe(-0x8000);
  });
});
