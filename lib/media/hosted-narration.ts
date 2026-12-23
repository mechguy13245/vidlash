import "server-only";
import { createHash } from "node:crypto";
import { MAX_VOICE_BYTES, MAX_WORD_TIMING_BYTES } from "../lessons/connected-types";
import { readWave } from "../lessons/media-speech";
import { lessonIssues } from "../lessons/messages";
import { parseNarrationWords, type NarrationWord } from "../lessons/narration-timing";
import type { Lesson } from "../lessons/types";
import { chooseNarrator, narrationLanguage, type NarrationProfile } from "./narration-preset";

export type StagedNarrationFile = { name: string; bytes: Buffer };
type NarrationOptions = { env?: NodeJS.ProcessEnv; signal?: AbortSignal; fetch?: typeof fetch };
type Recording = { wave: Buffer; words: NarrationWord[] };
type Json = Record<string, unknown>;

const sampleRate = 24000;
const responseLimit = 4 * 1024 * 1024;
const wordLimit = 1500;
const modelIds = new Set(["eleven_flash_v2_5", "eleven_multilingual_v2", "eleven_v4"]);

export class HostedNarrationError extends Error {
  constructor() {
    super(lessonIssues.narration);
  }
}

function enabled(env: NodeJS.ProcessEnv) {
  return env.VIDLASH_OFFLINE !== "1" && env.VIDLASH_HOSTED_NARRATION === "1";
}

function providers(env: NodeJS.ProcessEnv) {
  return {
    sarvamAvailable: !!env.SARVAM_API_KEY?.trim(),
    elevenLabsAvailable: env.VIDLASH_ELEVENLABS_ENABLED === "1" && !!env.ELEVENLABS_API_KEY?.trim(),
  };
}

export function hostedNarrationMode(env = process.env) {
  if (!enabled(env)) return "system";
  const { sarvamAvailable, elevenLabsAvailable } = providers(env);
  if (sarvamAvailable && env.VIDLASH_SARVAM_APPROVED_US_ENGLISH === "1" &&
      /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(env.VIDLASH_SARVAM_VOICE_US_EXPLAINER?.trim() ?? "")) return "hosted";
  if (elevenLabsAvailable && Object.entries(env).some(([key, value]) =>
    /^VIDLASH_ELEVENLABS_VOICE_US_(?:TUTOR|EXPLAINER)$/.test(key) &&
    /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(value?.trim() ?? ""))) return "hosted";
  return "unavailable";
}

async function post(get: typeof fetch, url: string, options: RequestInit, signal: AbortSignal): Promise<Json> {
  const result = await get(url, {
    ...options, method: "POST", redirect: "error", cache: "no-store",
    signal: AbortSignal.any([signal, AbortSignal.timeout(22_000)]),
  });
  if (!result.ok || !result.body || Number(result.headers.get("content-length")) > responseLimit) {
    await result.body?.cancel().catch(() => {});
    throw new HostedNarrationError();
  }
  const reader = result.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > responseLimit) throw new HostedNarrationError();
      chunks.push(value);
    }
    const value: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new HostedNarrationError();
    return value as Json;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

function audio(value: unknown) {
  if (typeof value !== "string" || value.length > responseLimit || !/^[A-Za-z0-9+/]+={0,2}$/.test(value))
    throw new HostedNarrationError();
  return Buffer.from(value, "base64");
}

function pcmWave(pcm: Buffer) {
  if (pcm.length < 2 || pcm.length % 2) throw new HostedNarrationError();
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function lengthOf(wave: Buffer) {
  const { pcm, rate } = readWave(wave);
  const seconds = pcm.length / (rate * 2);
  if (rate !== sampleRate || seconds > 60) throw new HostedNarrationError();
  for (let offset = 0; offset < pcm.length; offset += 2) {
    if (Math.abs(pcm.readInt16LE(offset)) >= 128) return seconds;
  }
  throw new HostedNarrationError();
}

const belowTwenty = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
function numberWord(value: string): string {
  const number = Number(value);
  if (number < 20) return belowTwenty[number];
  if (number < 100) return tens[Math.floor(number / 10)] + (number % 10 ? numberWord(String(number % 10)) : "");
  if (number < 1000) return belowTwenty[Math.floor(number / 100)] + "hundred" +
    (number % 100 ? numberWord(String(number % 100)) : "");
  return value;
}

function wordKey(text: string, language: NarrationProfile["language"], verbalizeNumbers: boolean) {
  const lower = text.normalize("NFKD").toLowerCase();
  const comparable = language === "en" && verbalizeNumbers
    ? lower.replace(/\b(?:0|[1-9][0-9]{0,2})\b/g, numberWord)
    : lower;
  const normalized = comparable.replace(/[^\p{L}\p{N}]/gu, "");
  // Saaras can write the spoken denominator without the dental consonant.
  return language === "en" && verbalizeNumbers && normalized === "eighths" ? "eights" : normalized;
}

const expansions: Record<string, string[]> = {
  "n't": ["not"], "'m": ["am"], "'re": ["are"], "'ve": ["have"],
  "'ll": ["will"], "'d": ["would", "had"], "'s": ["is", "has"],
};

function englishContraction(text: string) {
  const token = text.toLowerCase().replaceAll("’", "'").replace(/[^a-z']/g, "");
  if (token === "won't") return ["willnot"];
  if (token === "can't") return ["cannot"];
  if (token === "shan't") return ["shallnot"];
  const suffix = Object.keys(expansions).find(ending => token.length > ending.length && token.endsWith(ending));
  return suffix ? expansions[suffix].map(ending => token.slice(0, -suffix.length) + ending) : [];
}

function assignWords(
  text: string, heard: NarrationWord[], seconds: number, language: NarrationProfile["language"], verbalizeNumbers: boolean,
) {
  const key = (word: string) => wordKey(word, language, verbalizeNumbers);
  const recognized = heard.map(word => ({ ...word, key: key(word.text) })).filter(word => word.key);
  let cursor = 0;
  const words = (text.match(/\S+/gu) ?? []).map(token => {
    const expected = key(token);
    if (!expected) return { text: token, start: -1, end: -1 };
    const matches = language === "en" ? [expected, ...englishContraction(token)] : [expected];
    const start = recognized[cursor]?.start;
    let matched = "";
    let end: number | undefined;
    while (!matches.includes(matched) && matches.some(match => match.startsWith(matched)) && cursor < recognized.length) {
      const word = recognized[cursor++];
      matched += word.key;
      end = word.end;
    }
    if (!matches.includes(matched) || start === undefined || end === undefined) throw new HostedNarrationError();
    return { text: token, start: Math.max(0, start), end: Math.min(seconds, end) };
  });
  if (cursor !== recognized.length) throw new HostedNarrationError();
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const next = words[i + 1];
    if (word.start < 0) {
      // A standalone dash, for example, has no sound of its own. Give it
      // only a tiny interval at the adjoining word boundary.
      const previous = words[i - 1];
      const edge = next?.start >= 0 ? next.start : Math.min(seconds, (previous?.end ?? 0) + 0.001);
      word.end = Math.max(0.001, edge);
      word.start = word.end - 0.001;
      if (previous && previous.end > word.start) previous.end = word.start;
    } else if (next?.start >= 0 && next.start < word.end) {
      word.end = next.start;
    }
  }
  return parseNarrationWords(text, { version: 1, words }, seconds);
}

function timedWords(value: unknown): NarrationWord[] {
  if (!Array.isArray(value) || !value.length || value.length > wordLimit) throw new HostedNarrationError();
  return value.map(item => {
    if (!item || typeof item.text !== "string" || !Number.isFinite(item.start) ||
      !Number.isFinite(item.end) || item.start < 0 || item.end < item.start) throw new HostedNarrationError();
    return { text: item.text, start: item.start, end: item.end };
  });
}

function elevenWords(value: unknown): NarrationWord[] {
  if (!value || typeof value !== "object") throw new HostedNarrationError();
  const { characters, character_start_times_seconds: starts, character_end_times_seconds: ends } = value as Json;
  if (!Array.isArray(characters) || !Array.isArray(starts) || !Array.isArray(ends) ||
    characters.length !== starts.length || characters.length !== ends.length || characters.length > wordLimit * 4)
    throw new HostedNarrationError();
  const words: NarrationWord[] = [];
  let word: NarrationWord | undefined;
  for (let i = 0; i < characters.length; i++) {
    const character = characters[i];
    if (typeof character !== "string" || [...character].length !== 1 ||
      !Number.isFinite(starts[i]) || !Number.isFinite(ends[i]) || starts[i] < 0 || ends[i] < starts[i])
      throw new HostedNarrationError();
    if (/\s/u.test(character)) {
      word = undefined;
    } else if (word) {
      word.text += character;
      word.end = ends[i];
    } else {
      word = { text: character, start: starts[i], end: ends[i] };
      words.push(word);
    }
  }
  return words;
}

async function record(
  text: string, profile: NarrationProfile, get: typeof fetch, env: NodeJS.ProcessEnv, signal: AbortSignal,
): Promise<Recording> {
  if (profile.provider === "elevenlabs") {
    const model = env.VIDLASH_ELEVENLABS_MODEL?.trim() || "eleven_flash_v2_5";
    if (!modelIds.has(model)) throw new HostedNarrationError();
    const result = await post(get,
      "https://api.elevenlabs.io/v1/text-to-speech/" + profile.voiceId + "/with-timestamps?output_format=pcm_24000", {
        headers: { "xi-api-key": env.ELEVENLABS_API_KEY!.trim(), "content-type": "application/json" },
        body: JSON.stringify({ text, model_id: model, ...(model !== "eleven_multilingual_v2" && { language_code: profile.language }) }),
      }, signal);
    const wave = pcmWave(audio(result.audio_base64));
    const words = assignWords(text, elevenWords(result.alignment), lengthOf(wave), profile.language, false);
    return { wave, words };
  }

  const headers = { "api-subscription-key": env.SARVAM_API_KEY!.trim() };
  const result = await post(get, "https://api.sarvam.ai/text-to-speech", {
    headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify({
      text, speaker: profile.voiceId, model: "bulbul:v4-flash", language_code: "en-IN",
      speech_sample_rate: sampleRate, output_audio_codec: "wav", pace: profile.pace ?? 1, temperature: 0.35,
    }),
  }, signal);
  const wave = audio(Array.isArray(result.audios) ? result.audios[0] : undefined);
  const seconds = lengthOf(wave);
  const form = new FormData();
  form.set("file", new Blob([Uint8Array.from(wave)], { type: "audio/wav" }), "narration.wav");
  form.set("model", "saaras:v4");
  form.set("language_code", "en-IN");
  form.set("timestamp_granularity", "word");
  async function aligned(mode: "verbatim" | "transcribe") {
    form.set("mode", mode);
    const timing = await post(get, "https://api.sarvam.ai/speech-to-text", { headers, body: form }, signal);
    try {
      const heard = timedWords(timing.words);
      try {
        return assignWords(text, heard, seconds, profile.language, false);
      } catch {
        return assignWords(text, heard, seconds, profile.language, true);
      }
    } catch {
      return undefined;
    }
  }
  // An alternate decoding mode can recover a missed word without changing
  // the recording. Transport and account failures still go to provider fallback.
  const words = await aligned("verbatim") ?? await aligned("transcribe");
  if (!words) throw new HostedNarrationError();
  return { wave, words };
}

async function stage(
  lines: string[], profile: NarrationProfile, get: typeof fetch, env: NodeJS.ProcessEnv, signal: AbortSignal,
) {
  const staged: StagedNarrationFile[] = [];
  let waveBytes = 0;
  let timingBytes = 0;
  for (let start = 0; start < lines.length; start += 3) {
    const batch = lines.slice(start, start + 3);
    const controller = new AbortController();
    const batchSignal = AbortSignal.any([signal, controller.signal]);
    const recordings = await Promise.all(batch.map(line => record(line, profile, get, env, batchSignal)))
      .catch(error => { controller.abort(); throw error; });
    recordings.forEach(({ wave, words }, i) => {
      const name = createHash("sha256").update(batch[i]).digest("hex");
      const sidecar = Buffer.from(JSON.stringify({ version: 1, words }));
      waveBytes += wave.length;
      timingBytes += sidecar.length;
      if (waveBytes > MAX_VOICE_BYTES || timingBytes > MAX_WORD_TIMING_BYTES) throw new HostedNarrationError();
      staged.push({ name: name + ".wav", bytes: wave }, { name: name + ".timing.json", bytes: sidecar });
    });
  }
  return staged;
}

export async function prepareHostedNarration(
  lesson: Lesson, { env = process.env, signal, fetch: get = fetch }: NarrationOptions = {},
): Promise<StagedNarrationFile[] | undefined> {
  if (!enabled(env)) return;
  const language = narrationLanguage(lesson);
  const availability = providers(env);
  const profile = chooseNarrator(lesson, { env, language, ...availability });
  if (language === "es" && !profile) return;
  if (!profile) throw new HostedNarrationError();
  const lines = [...new Set(lesson.scenes.map(scene => scene.narration.trim().replace(/\s+/gu, " ")))];
  if (!lines.length || lesson.scenes.length > 20 || lines.some(line => !line || line.length > wordLimit))
    throw new HostedNarrationError();
  const deadline = AbortSignal.timeout(100_000);
  const combined = signal ? AbortSignal.any([signal, deadline]) : deadline;
  try {
    return await stage(lines, profile, get, env, combined);
  } catch {
    if (combined.aborted) throw new HostedNarrationError();
    const alternate = chooseNarrator(lesson, {
      env, language,
      sarvamAvailable: availability.sarvamAvailable && profile.provider !== "sarvam",
      elevenLabsAvailable: availability.elevenLabsAvailable && profile.provider !== "elevenlabs",
    });
    if (!alternate) throw new HostedNarrationError();
    try {
      return await stage(lines, alternate, get, env, combined);
    } catch {
      throw new HostedNarrationError();
    }
  }
}
