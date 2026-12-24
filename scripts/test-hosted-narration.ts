import assert from "node:assert/strict";
import { test } from "node:test";
import { readWave } from "../lib/lessons/media-speech";
import type { Lesson } from "../lib/lessons/types";
import { HostedNarrationError, hostedNarrationMode, prepareHostedNarration } from "../lib/media/hosted-narration";

const sarvam: NodeJS.ProcessEnv = {
  NODE_ENV: "test",
  VIDLASH_HOSTED_NARRATION: "1",
  SARVAM_API_KEY: "fixture-sarvam",
  VIDLASH_SARVAM_APPROVED_US_ENGLISH: "1",
  VIDLASH_SARVAM_VOICE_US_EXPLAINER: "sarang_en_narration",
};
const both = {
  ...sarvam, ELEVENLABS_API_KEY: "fixture-eleven",
  VIDLASH_ELEVENLABS_ENABLED: "1",
  VIDLASH_ELEVENLABS_VOICE_US_TUTOR: "fixture-us-tutor",
};
const build = (title: string, ...lines: string[]): Lesson => ({
  title, mode: "notes", sources: [],
  scenes: lines.map(narration => ({ heading: "Example", visual: "flow|First|Second", narration })),
});

const pcm = Buffer.alloc(24_000 * 2);
test("fal uses one US voice and splits native timing after one inference request", async () => {
  const env = { ...both, VIDLASH_NARRATION_PROVIDER: "fal", FAL_KEY: "fixture-fal" };
  const lesson = build("What is Stoicism?", "Pause. Look again.", "Choose your response.");
  const text = lesson.scenes.map(scene => scene.narration).join("\n\n");
  const timing = [...text].map((_, index) => index * .04);
  const chunks = [[0, 7], [7, text.length]].map(([start, end]) => ({
    characters: [...text.slice(start, end)],
    character_start_times_seconds: timing.slice(start, end),
    character_end_times_seconds: timing.slice(start, end).map(time => time + .035),
  }));
  const calls: string[] = [];
  const files = await prepareHostedNarration(lesson, { env, fetch: async (input, options) => {
    const url = String(input);
    calls.push(url);
    if (url === "https://fal.run/fal-ai/elevenlabs/tts/eleven-v3") {
      assert.equal(options?.method, "POST");
      assert.equal(new Headers(options?.headers).get("authorization"), "Key fixture-fal");
      assert.deepEqual(JSON.parse(String(options?.body)), {
        text, voice: "Liam", language_code: "en", timestamps: true,
        output_format: "pcm_24000", stability: .5, apply_text_normalization: "off",
      });
      return Response.json({ audio: { url: "https://v3.fal.media/example.pcm" }, timestamps: chunks });
    }
    assert.equal(url, "https://v3.fal.media/example.pcm");
    assert.equal(new Headers(options?.headers).has("authorization"), false);
    return new Response(Buffer.alloc(96_000, 8));
  } });
  assert.equal(calls.length, 2);
  assert.equal(files?.length, 4);
  assert.equal(readWave(files![0].bytes).pcm.length + readWave(files![2].bytes).pcm.length, 96_000);
  assert.deepEqual(JSON.parse(files![1].bytes.toString()).words.map((word: { text: string }) => word.text),
    ["Pause.", "Look", "again."]);
  const second = JSON.parse(files![3].bytes.toString()).words;
  assert.deepEqual(second.map((word: { text: string }) => word.text), ["Choose", "your", "response."]);
  assert(second[0].start < .15);
});

test("fal denial fails once without recording with another provider", async () => {
  const env = { ...both, VIDLASH_NARRATION_PROVIDER: "fal", FAL_KEY: "fixture-fal" };
  const lesson = build("How vaccines work", "The immune system remembers.");
  let attempts = 0;
  await assert.rejects(prepareHostedNarration(lesson, { env, fetch: async () => {
    attempts++;
    return new Response("private provider detail", { status: 403 });
  } }), error => error instanceof HostedNarrationError && !error.message.includes("private provider"));
  assert.equal(attempts, 1);
  assert.equal(hostedNarrationMode({ ...env, FAL_KEY: "" }), "unavailable");
});

pcm.writeInt16LE(9_000, 100);
const wave = Buffer.alloc(44);
wave.write("RIFF");
wave.writeUInt32LE(wave.length + pcm.length - 8, 4);
wave.write("WAVEfmt ", 8);
wave.writeUInt32LE(16, 16);
wave.writeUInt16LE(1, 20);
wave.writeUInt16LE(1, 22);
wave.writeUInt32LE(24_000, 24);
wave.writeUInt32LE(48_000, 28);
wave.writeUInt16LE(2, 32);
wave.writeUInt16LE(16, 34);
wave.write("data", 36);
wave.writeUInt32LE(pcm.length, 40);

function sarvamAudio(overrides: Buffer = pcm) {
  return Response.json({ audios: [Buffer.concat([wave, overrides]).toString("base64")] });
}

function elevenAudio(text: string) {
  const characters = [...text];
  return Response.json({
    audio_base64: pcm.toString("base64"),
    alignment: {
      characters, character_start_times_seconds: characters.map((_, i) => i * .03),
      character_end_times_seconds: characters.map((_, i) => (i + 1) * .03),
    },
  });
}

function words(tokens: string[]) {
  return Response.json({
    words: tokens.map((text, i) => ({ text, start: .10 + i * .17, end: .16 + i * .17 })),
  });
}

test("offline and preserved Spanish lessons make zero provider requests", async () => {
  const never: typeof fetch = async () => assert.fail("Unexpected narration provider call");
  assert.equal(await prepareHostedNarration(build("Sun", "The Sun shines."), {
    env: { ...both, VIDLASH_OFFLINE: "1" }, fetch: never,
  }), undefined);
  assert.equal(await prepareHostedNarration(build("¿Por qué flotan los barcos?", "El agua empuja el casco."), {
    env: both, fetch: never,
  }), undefined);
  assert.equal(hostedNarrationMode({ ...both, VIDLASH_OFFLINE: "1" }), "system");
  assert.equal(hostedNarrationMode({ ...both, SARVAM_API_KEY: "", ELEVENLABS_API_KEY: "" }), "unavailable");
});

test("Sarvam word pauses stay intact and spoken numbers map onto the original script", async () => {
  const calls: string[] = [];
  const files = await prepareHostedNarration(build("Learning", "Use  12 pieces.", "Use 12 pieces."), {
    env: sarvam, fetch: async (input, options) => {
      const endpoint = String(input);
      calls.push(endpoint);
      assert.equal(options?.redirect, "error");
      assert.equal(new Headers(options?.headers).get("api-subscription-key"), "fixture-sarvam");
      if (endpoint.endsWith("text-to-speech")) {
        const request = JSON.parse(String(options?.body));
        assert.equal(request.speaker, "sarang_en_narration");
        assert.equal(request.text, "Use 12 pieces.");
        return sarvamAudio();
      }
      assert(options?.body instanceof FormData);
      assert.equal(options.body.get("timestamp_granularity"), "word");
      return words(["use", "twelve", "pieces"]);
    },
  });
  assert.equal(files?.length, 2);
  assert.equal(calls.length, 2);
  assert.deepEqual(readWave(files![0].bytes).pcm, pcm);
  assert.deepEqual(JSON.parse(files![1].bytes.toString()).words.map((word: { text: string }) => word.text),
    ["Use", "12", "pieces."]);
  assert.equal(JSON.parse(files![1].bytes.toString()).words[1].start, .27);
});

test("an expanded contraction uses the full spoken interval and keeps the supplied caption", async () => {
  const files = await prepareHostedNarration(build("Learning", "Here’s a pizza."), {
    env: sarvam, fetch: async (input) => String(input).endsWith("text-to-speech")
      ? sarvamAudio()
      : words(["Here", "is", "a", "pizza."]),
  });
  const word = JSON.parse(files![1].bytes.toString()).words[0];
  assert.deepEqual(word, { text: "Here’s", start: .10, end: .33 });
});

test("fraction words keep the source spelling when recognition writes the denominator differently", async () => {
  const files = await prepareHostedNarration(build("Fractions", "Use eighths."), {
    env: sarvam, fetch: async (input) => String(input).endsWith("text-to-speech")
      ? sarvamAudio()
      : words(["Use", "eights."]),
  });
  assert.deepEqual(JSON.parse(files![1].bytes.toString()).words[1], { text: "eighths.", start: .27, end: .33 });
});

test("a transcript mismatch can retry recognition on the same WAV", async () => {
  const modes: unknown[] = [];
  let recordings = 0;
  const files = await prepareHostedNarration(build("Learning", "Your answer."), {
    env: sarvam, fetch: async (input, options) => {
      if (String(input).endsWith("text-to-speech")) {
        recordings++;
        return sarvamAudio();
      }
      const mode = (options?.body as FormData).get("mode");
      modes.push(mode);
      return words([mode === "verbatim" ? "An" : "Your", "answer."]);
    },
  });
  assert.equal(files?.length, 2);
  assert.equal(recordings, 1);
  assert.deepEqual(modes, ["verbatim", "transcribe"]);
});

test("one ElevenLabs actor and native timestamps are used throughout a tutor lesson", async () => {
  const files = await prepareHostedNarration(build("Fractions", "Add two.", "Divide now."), {
    env: both, fetch: async (input, request) => {
      assert.match(String(input), /elevenlabs.io.*fixture-us-tutor\/with-timestamps\?/);
      assert.equal(new Headers(request?.headers).get("xi-api-key"), "fixture-eleven");
      const { text } = JSON.parse(String(request?.body));
      return elevenAudio(text);
    },
  });
  assert.equal(files?.length, 4);
  const firstCue = JSON.parse(files![1].bytes.toString()).words;
  assert.deepEqual(firstCue, [
    { text: "Add", start: 0, end: .09 }, { text: "two.", start: .12, end: .24 },
  ]);
});

test("fallback records every scene with the same alternate actor", async () => {
  const fallbackLines: string[] = [];
  const script = ["Add two.", "Divide now."];
  const files = await prepareHostedNarration(build("Fractions", ...script), {
    env: both, fetch: async (input, request) => {
      const endpoint = String(input);
      if (endpoint.includes("elevenlabs")) {
        const { text } = JSON.parse(String(request?.body));
        return text === script[0] ? elevenAudio(text) : new Response("private provider detail", { status: 402 });
      }
      if (endpoint.endsWith("text-to-speech")) {
        const { text } = JSON.parse(String(request?.body));
        fallbackLines.push(text);
        // Put the scene index into a sample so the fixture STT identifies it.
        const scenePcm = Buffer.from(pcm);
        scenePcm[0] = script.indexOf(text);
        return sarvamAudio(scenePcm);
      }
      const form = request?.body as FormData;
      const bytes = new Uint8Array(await (form.get("file") as Blob).arrayBuffer());
      return words(script[bytes[44]].split(" "));
    },
  });
  assert.deepEqual(fallbackLines, script);
  assert.equal(files?.length, 4);
  assert.equal(JSON.parse(files![1].bytes.toString()).words[0].start, .1);
});

test("invalid responses and plausible but different transcript words fail without exposing diagnostics", async () => {
  for (const status of [401, 403, 429, 500]) {
    await assert.rejects(prepareHostedNarration(build("Sun", "The Sun shines."), {
      env: sarvam, fetch: async () => new Response("fixture-sarvam", { status }),
    }), HostedNarrationError);
  }
  await assert.rejects(prepareHostedNarration(build("Sun", "The Sun shines."), {
    env: sarvam, fetch: async (input) => String(input).endsWith("text-to-speech") ? sarvamAudio() : words(["The", "Moon", "shines"]),
  }), HostedNarrationError);
  await assert.rejects(prepareHostedNarration(build("Sun", "The Sun shines."), {
    env: sarvam, fetch: async () => sarvamAudio(Buffer.alloc(pcm.length)),
  }), HostedNarrationError);
});
