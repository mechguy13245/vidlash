import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { lstat, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import type { Lesson } from "./types";
import { elevenNarration, elevenVoice, hasElevenLabs } from "../media/tts";
import { joinCaptionClauses } from "./caption-phrases";
import { parseNarrationWords, type NarrationWord } from "./narration-timing";

const run = promisify(execFile);
export const FPS = 30;
export type Cue = { start: number; end: number; text: string };
export type Voice = { pcm: Buffer; rate: number; frames: number; cues: Cue[]; words?: Cue[]; cacheKey: string; wave: Buffer };

// macOS say inserts JUNK and FLLR chunks before the samples. Do not assume
// the 44-byte header of a minimal WAVE file.
export function readWave(data: Buffer) {
  if (data.toString("ascii", 0, 4) !== "RIFF" || data.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("The speech engine did not produce a WAVE file.");
  }
  let rate = 0;
  for (let offset = 12; offset + 8 <= data.length;) {
    const id = data.toString("ascii", offset, offset + 4);
    const length = data.readUInt32LE(offset + 4);
    offset += 8;
    if (offset + length > data.length) break;
    if (id === "fmt " && length >= 16 && data.readUInt16LE(offset) === 1 &&
      data.readUInt16LE(offset + 2) === 1 && data.readUInt16LE(offset + 14) === 16) {
      rate = data.readUInt32LE(offset + 4);
    }
    if (id === "data" && rate > 0 && rate % FPS === 0 && length > 0 && length % 2 === 0) {
      return { rate, pcm: data.subarray(offset, offset + length) };
    }
    offset += length + length % 2;
  }
  throw new Error("The speech engine must provide 16-bit mono PCM at 22050 or 24000 Hz.");
}

// Keep short clauses intact. Balance the end of the sentence so the final
// word never flashes by in a caption of its own.
export function captionPhrases(text: string) {
  const words = text.split(/\s+/);
  // Minimize awkward breaks, including a stranded last word and a
  // preposition separated from the noun at the beginning of the next cue.
  const cost = Array<number>(words.length + 1).fill(Infinity);
  const next = Array<number>(words.length);
  cost[words.length] = 0;
  for (let i = words.length - 1; i >= 0; i--) {
    for (let j = i + 1; j <= Math.min(i + 7, words.length); j++) {
      const length = words.slice(i, j).join(" ").length;
      if (length > 35 && j > i + 1) break;
      const last = words[j - 1];
      const score = cost[j] + 1 + ((length - 25) / 12) ** 2 + (j - i === 1 ? 5 : 0)
        + (/^(a|an|the|and|to|at|of|for|but|into|in|from|your|with|our)$/i.test(last) ? 3 : 0)
        - (/[,.!?;]$/.test(last) ? 1 : 0);
      if (score < cost[i]) { cost[i] = score; next[i] = j; }
      if (/[.!?]$/.test(last)) break;
    }
  }
  const pages: string[] = [];
  for (let i = 0; i < words.length; i = next[i]) pages.push(words.slice(i, next[i]).join(" "));
  return joinCaptionClauses(pages, page => page).map(group => group.join(" "));
}

function weight(text: string) {
  return text.split(/\s+/).reduce((n, word) =>
    n + 1 + Math.min(word.length, 18) * .24 + (/[.!?]$/.test(word) ? 2 : /[,;]$/.test(word) ? 1 : 0), 0);
}

/** Use the measured length of each spoken scene. Find nearby low-energy
 * gaps for phrase changes so a pause delays the next caption. */
function align(text: string, pcm: Buffer, rate: number, frames: number): Cue[] {
  const pages = captionPhrases(text);
  const weights = pages.map(weight);
  const total = weights.reduce((a, b) => a + b, 0);
  const frameBytes = rate / FPS * 2;
  let loudest = 0;
  const peaks = Array.from({ length: Math.ceil(pcm.length / frameBytes) }, (_, i) => {
    let peak = 0;
    for (let j = i * frameBytes; j < Math.min((i + 1) * frameBytes, pcm.length); j += 2) {
      peak = Math.max(peak, Math.abs(pcm.readInt16LE(j)));
    }
    loudest = Math.max(loudest, peak);
    return peak;
  });
  if (loudest < 128 || peaks.length < pages.length) throw new Error("The narration was silent or incomplete.");
  let count = 0;
  let end = 0;
  // Prefer at least 0.8 s and at most 22 characters per second. Reserve
  // time for the rest of the phrase group before snapping to a quiet gap.
  // On unusually fast speech shrink the budget proportionally. Never
  // stretch the audio or skip a word to meet a reading-speed target.
  const needs = pages.map((page) => Math.ceil(FPS * Math.max(0.8, page.length / 22)));
  const ratio = Math.min(1, peaks.length / needs.reduce((sum, n) => sum + n, 0));
  const minimum = needs.map((n) => Math.max(1, Math.floor(n * ratio)));
  let reserved = minimum.reduce((sum, n) => sum + n, 0);
  if (reserved > peaks.length) {
    minimum.fill(1);
    reserved = minimum.length;
  }
  return pages.map((page, i) => {
    const start = end;
    count += weights[i];
    if (i === pages.length - 1) return { start, end: frames, text: page };
    const target = Math.round(peaks.length * count / total);
    reserved -= minimum[i];
    const lo = start + minimum[i];
    const hi = peaks.length - reserved;
    end = Math.min(hi, Math.max(lo, target));
    let best = Infinity;
    for (let f = Math.max(lo, target - 12); f <= Math.min(hi, target + 12); f++) {
      const score = Math.abs(target - f) + 10 * Math.min(1, peaks[f - 1] * 8 / loudest);
      if (score < best) { best = score; end = f; }
    }
    return { start, end, text: page };
  });
}

export type Profile = { command: string; settings: string[]; output: string };
const padding = 7;
const normalize = (text: string) => text.trim().replace(/\s+/g, " ");
const macVoice = () => process.platform === "darwin" && !process.env.VIDLASH_ESPEAK_PATH;

function profile(wpm: number, nativeRate?: number, spanish = false): Profile {
  if (!macVoice()) {
    return {
      command: process.env.VIDLASH_ESPEAK_PATH || "espeak-ng",
      settings: ["-v", spanish ? "es" : "en-us", "-s", String(Math.min(185, Math.max(135, wpm)))],
      output: "-w",
    };
  }
  // Preserve the calibrated sample and supplied-script rates.
  const speed = nativeRate ?? (wpm < 139 ? 50 : wpm < 151 ? 65 : wpm < 164 ? 100 : wpm < 178 ? 140 : 165);
  return {
    command: "/usr/bin/say",
    settings: ["-v", spanish ? "Paulina" : "Samantha", "-r", String(speed), "--data-format=LEI16@24000"],
    output: "-o",
  };
}

function waveKey({ command, settings }: Profile, text: string) {
  return createHash("sha256").update(JSON.stringify([command, settings, text])).digest("hex") + ".wav";
}

// Samantha's rate argument is quantized. These are measured duration ratios
// relative to -r 100, not absolute words per minute. Select once before
// recording. Keep the spoken samples intact when fitting scene pauses.
const nativeRates = [
  [15, 1.25], [45, 1.17], [50, 1.08], [100, 1], [140, 0.92], [165, 0.835], [185, 0.8], [190, 0.775],
] as const;

function estimateRate(text: string, words: number, seconds: number, sceneCount: number) {
  // Approximate the reading load of English prose at the reference rate.
  // Dates and numbers take longer to say than their printed length suggests.
  const letters = text.length - words + 1;
  const punctuation = (text.match(/[?!]|\.(?=\s|$)/g)?.length ?? 0) * 0.18 + (text.match(/[,;:]/g)?.length ?? 0) * 0.08;
  const estimate = words * 0.1 + letters * 0.055 + (text.match(/\d/g)?.length ?? 0) * 0.4 + punctuation;
  const budget = seconds - 0.46 * sceneCount;
  const error = (factor: number) => Math.abs(estimate * factor - budget);
  return nativeRates.reduce((best, candidate) => error(candidate[1]) < error(best[1]) ? candidate : best)[0];
}

// Pick one language for the recording, including short lines without
// distinctive words. Keep the language in the voice cache key via settings.
export function spanishNarration(text: string) {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  const hints = new Set(words.filter(word => /^(?:qué|cómo|por|cuando|dónde|esta|este|del|una|el|la|las|los|con|que|para|es|como|en|su|más|se|no)$/u.test(word)));
  const articles = [...hints].filter(word => /^(?:el|la|las|los|del)$/.test(word));
  return hints.size >= 4 || /[¿¡]/.test(text) || (words.length <= 15 && articles.length >= 2);
}

async function recordingProfile(lines: string[], target: number, timed: boolean, parentDir?: string) {
  const text = lines.join(" ");
  const words = text.split(" ").length;
  const wpm = Math.round(words * 60 / target);
  const spanish = spanishNarration(text);
  const preferred = profile(wpm, timed && macVoice() ? estimateRate(text, words, target, lines.length) : undefined, spanish);
  if (!parentDir) return { profile: preferred, reused: false };

  // A small edit can otherwise cross a rate boundary and invalidate every
  // unchanged recording. Recover the parent's settings from its exact keys,
  // without reading other libraries or storing narration in a manifest.
  const keys = new Set(await readdir(path.join(/*turbopackIgnore: true*/ parentDir, ".voice")).catch(() => []));
  if (!keys.size) return { profile: preferred, reused: false };
  const profiles = macVoice()
    ? [...nativeRates.map(([rate]) => profile(wpm, rate, spanish)), profile(wpm, 65, spanish)]
    : Array.from({ length: 51 }, (_, index) => profile(135 + index, undefined, spanish));
  for (const candidate of profiles) {
    const matches = lines.filter(line => keys.has(waveKey(candidate, line))).length;
    if (matches >= lines.length / 2) return { profile: candidate, reused: true };
  }
  return { profile: preferred, reused: false };
}

/**
 * The pre-recording rate is an estimate. When the measured speech would
 * overrun the requested length, choose the slowest supported setting that
 * fits, within the existing rate range. Never trims or skips any words.
 */
export function fasterProfile(current: Profile, spoken: number, budget: number): Profile | undefined {
  if (budget <= 0 || spoken <= budget) return;
  const speed = Number(current.settings[3]);
  if (current.command === "/usr/bin/say") {
    const ratio = nativeRates.find(([rate]) => rate === speed)?.[1];
    const faster = nativeRates.filter(([, candidate]) => ratio !== undefined && candidate < ratio);
    if (ratio === undefined || !faster.length) return;
    const needed = ratio * budget / spoken;
    const fits = faster.filter(([, candidate]) => candidate <= needed);
    const [rate] = fits.length
      ? fits.reduce((slowest, candidate) => candidate[1] > slowest[1] ? candidate : slowest)
      : faster.reduce((fastest, candidate) => candidate[1] < fastest[1] ? candidate : fastest);
    return withSpeed(current, rate);
  }
  const wpm = Math.min(185, Math.ceil(speed * spoken / budget));
  return Number.isFinite(speed) && wpm > speed ? withSpeed(current, wpm) : undefined;
}

// Keep the engine, voice and output format; change only the speed argument.
const withSpeed = (current: Profile, speed: number): Profile =>
  ({ ...current, settings: current.settings.map((value, index) => index === 3 ? String(speed) : value) });

export function narrate(narration: string, dir: string, index: number, wpm: number, parentDir?: string) {
  return synthesize(normalize(narration), dir, index, profile(wpm), parentDir);
}

async function synthesize(text: string, dir: string, index: number, voice: Profile, parentDir?: string): Promise<Voice> {
  if (!text || text.length > 1500) throw new Error("Use a short spoken paragraph for each scene.");
  const source = path.join(dir, index + ".txt");
  const wav = path.join(/*turbopackIgnore: true*/ dir, index + ".wav");
  const { command, settings, output } = voice;
  const cacheKey = waveKey(voice, text);
  // A revision may only reuse audio from its own verified parent. Deleting
  // or expiring the original during a render simply turns this into a miss.
  let wave = parentDir ? await readFile(path.join(/*turbopackIgnore: true*/ parentDir, ".voice", cacheKey)).catch(() => null) : null;
  if (!wave) {
    // Text is data, never an executable argument. Suppress embedded voice commands.
    await writeFile(source, text.replace(/\[\[|\]\]/g, " "), { mode: 0o600 });
    try {
      await run(command, [...settings, output, wav, "-f", source], {
        timeout: 30_000,
        env: { NODE_ENV: process.env.NODE_ENV, PATH: process.env.PATH, HOME: process.env.HOME, LANG: "en_US.UTF-8" },
      });
    } catch {
      throw new Error(macVoice() ? "The selected local voice is unavailable." : "Install espeak-ng or set VIDLASH_ESPEAK_PATH to the speech executable.");
    }
    wave = await readFile(wav);
  }
  return timedRecording(text, wave, cacheKey);
}

function timedRecording(text: string, wave: Buffer, cacheKey: string): Voice {
  const { rate, pcm } = readWave(wave);
  const bytesPerFrame = 2 * rate / FPS;
  const frames = Math.ceil(pcm.length / bytesPerFrame) + padding;
  if (frames > FPS * 60) throw new Error("The spoken scene is too long. Shorten the narration.");
  const padded = Buffer.alloc(frames * bytesPerFrame);
  pcm.copy(padded);
  return { rate, pcm: padded, frames, cacheKey, wave, cues: align(text, pcm, rate, frames) };
}

function timedWords(words: NarrationWord[], speechFrames: number): Cue[] {
  if (words.length > speechFrames) throw new Error("Narration word timings do not fit the recording.");
  let cursor = 0;
  return words.map(({ text, start, end }, index) => {
    const remaining = words.length - index - 1;
    const last = speechFrames - remaining;
    const from = Math.min(last - 1, Math.max(cursor, Math.round(start * FPS)));
    cursor = Math.min(last, Math.max(from + 1, Math.round(end * FPS)));
    return { text, start: from, end: cursor };
  });
}

function alignedRecording(text: string, recording: Voice, value: unknown): Voice {
  const speech = readWave(recording.wave).pcm.length / (recording.rate * 2);
  const words = timedWords(parseNarrationWords(text, value, speech), recording.frames - padding);
  let index = 0;
  let start = 0;
  const cues = captionPhrases(text).map(page => {
    index += page.split(" ").length;
    const end = words[index]?.start ?? recording.frames;
    const cue = { text: page, start, end };
    start = end;
    return cue;
  });
  return { ...recording, words, cues };
}

// Hosted packs require every line's WAV and timing. Local operator-installed
// packs keep their existing behavior when a line is missing.
async function preparedNarration(lines: string[]): Promise<Map<string, Voice> | undefined> {
  const directory = process.env.VIDLASH_NARRATION_DIR;
  const requireAlignment = process.env.VIDLASH_REQUIRE_ALIGNED_NARRATION === "1";
  if (!directory && !requireAlignment) return;
  const voices = new Map<string, Voice>();
  try {
    if (!directory) throw new Error("Missing narration directory.");
    for (const text of new Set(lines)) {
      const key = createHash("sha256").update(text).digest("hex");
      const wavePath = path.join(/*turbopackIgnore: true*/ directory, key + ".wav");
      if (requireAlignment) await checkPreparedFile(wavePath, 60 * 48000 + 44);
      const wave = await readFile(wavePath);
      const recorded = timedRecording(text, wave, key + ".wav");
      if (recorded.rate !== 24000) throw new Error("Invalid narration sample rate.");
      if (requireAlignment) {
        const timingPath = path.join(/*turbopackIgnore: true*/ directory, key + ".timing.json");
        await checkPreparedFile(timingPath, 128 * 1024);
        voices.set(text, alignedRecording(text, recorded, JSON.parse(await readFile(timingPath, "utf8"))));
      } else {
        voices.set(text, recorded);
      }
    }
    return voices;
  } catch {
    if (requireAlignment) throw new Error("The prepared narration is incomplete or invalid.");
    return;
  }
}

async function checkPreparedFile(file: string, maxBytes: number) {
  const info = await lstat(file);
  if (!info.isFile() || info.size < 1 || info.size > maxBytes) throw new Error("Invalid narration file.");
}

function waveFile(pcm: Buffer) {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(24000, 24);
  header.writeUInt32LE(48000, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

async function recordEleven(text: string, parentDir?: string) {
  const id = elevenVoice("narrator");
  const model = process.env.ELEVENLABS_MODEL_ID || "eleven_v3";
  const key = waveKey({ command: "elevenlabs", settings: [id, model, "pcm_24000"], output: "" }, text);
  const prior = parentDir
    ? await readFile(path.join(/*turbopackIgnore: true*/ parentDir, ".voice", key)).catch(() => null)
    : null;
  return timedRecording(text, prior ?? waveFile(await elevenNarration(text, id, model)), key);
}

/** Record each distinct line once. Scene duration and captions use the same frame clock. */
export async function recordVoices(lesson: Lesson, dir: string, seconds: number, parentDir?: string): Promise<Voice[]> {
  const lines = lesson.scenes.map(scene => normalize(scene.narration));
  const timed = lesson.mode !== "sample" && lesson.mode !== "notes";
  const prepared = await preparedNarration(lines);
  const live = !prepared && process.env.VIDLASH_LESSON_VOICE === "elevenlabs" && hasElevenLabs();
  const chosen = !prepared && !live ? await recordingProfile(lines, seconds, timed, parentDir) : undefined;
  const batchSize = live ? 2 : 6;
  const record = async (selected: Profile | undefined) => {
    const recordings = new Map<string, Promise<Voice>>();
    const recorded: Voice[] = [];
    for (let i = 0; i < lines.length; i += batchSize) {
      const batch = lines.slice(i, i + batchSize).map((line, j) => {
        if (!recordings.has(line)) {
          const cached = prepared?.get(line);
          const recording = cached ? Promise.resolve(cached)
            : selected ? synthesize(line, dir, i + j, selected, parentDir)
            : recordEleven(line, parentDir);
          recordings.set(line, recording);
        }
        return recordings.get(line)!;
      });
      // Always wait for all file writers before an error can trigger directory cleanup.
      for (const result of await Promise.allSettled(batch)) {
        if (result.status === "rejected") throw result.reason;
        recorded.push(result.value);
      }
    }
    return recorded;
  };
  const measured = (recorded: Voice[]) => recorded.reduce((sum, voice) => sum + voice.frames - padding, 0);
  let voices = await record(chosen?.profile);
  // Correct a measured overrun of more than one second. A revision that reuses
  // its parent's recordings keeps the parent's voice settings instead.
  const budget = seconds * FPS - 3 * lines.length;
  if (chosen && timed && !chosen.reused && measured(voices) - budget > FPS) {
    const faster = fasterProfile(chosen.profile, measured(voices), budget);
    if (faster) {
      const retimed = await record(faster);
      if (measured(retimed) < measured(voices)) voices = retimed;
    }
  }

  // Distribute the rounding remainder, keeping all speech and at least three
  // silent frames per scene. With very short scripts, prefer ending early to
  // adding long stretches of silence. Each occurrence has its own final cue.
  const count = voices.length;
  const spoken = measured(voices);
  const maxPause = Math.round((timed ? 1.2 : 0.9) * FPS);
  const pause = Math.max(3 * count, Math.min(maxPause * count, seconds * FPS - spoken));
  // A prediction needs a beat of silence *before* the next scene.
  // Borrow from the other pauses without shortening any spoken audio.
  const questions = lesson.scenes.map((scene, i) =>
    i + 1 < count && scene.visual.startsWith("choice|") && scene.narration.includes("?"));
  const slots = questions.filter(Boolean).length;
  const bonus = slots ? Math.min(
    Math.round(0.85 * FPS), Math.max(0, Math.floor(1.3 * FPS - pause / count)),
    Math.floor((pause - count * 3) / slots),
  ) : 0;
  const base = pause - bonus * slots;
  const boundary = (i: number) => Math.round(i * base / count);
  return voices.map((voice, index) => {
    if (voice.rate !== voices[0].rate) throw new Error("The speech sample rate changed during recording.");
    const distributed = boundary(index + 1) - boundary(index) + (questions[index] ? bonus : 0);
    // Leave the last illustration visible after natural narration finishes.
    const gap = prepared && index === count - 1 ? Math.max(Math.round(0.4 * FPS), distributed) : distributed;
    const frames = voice.frames - padding + (questions[index] ? Math.max(FPS, gap) : gap);
    const pcm = Buffer.concat([voice.pcm], frames * voice.rate * 2 / FPS);
    const cues = voice.cues.map((cue, i) => i === voice.cues.length - 1 ? { ...cue, end: frames } : cue);
    return { ...voice, frames, pcm, cues };
  });
}

function timestamp(frame: number) {
  return new Date(Math.round(frame * 1000 / FPS)).toISOString().slice(11, 23);
}

export function webVtt(voices: Voice[]) {
  let offset = 0;
  const cues = voices.flatMap(voice => {
    const rows = voice.cues.map(({ start, end, text }) => {
      const escaped = text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
      return `${timestamp(offset + start)} --> ${timestamp(offset + end)}\n${escaped}\n\n`;
    });
    offset += voice.frames;
    return rows;
  });
  return "WEBVTT\n\n" + cues.join("");
}
