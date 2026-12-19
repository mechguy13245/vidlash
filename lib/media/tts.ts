import "server-only";
import type { Word } from "@/lib/canvas/types";
import { WORDS_PER_SECOND } from "@/lib/canvas/presets";

/**
 * Voice with word timings. ElevenLabs "text to speech with timestamps" returns
 * character-level alignment, grouped here into words: that gives the clip
 * length and caption timing with no transcription step.
 */
export const hasElevenLabs = () => process.env.VIDLASH_OFFLINE !== "1" && process.env.VIDLASH_MEDIA_LIVE === "1" && Boolean(process.env.ELEVENLABS_API_KEY);

/** Canvas voice ids → ElevenLabs voice ids. Set ELEVENLABS_VOICE_<ID> per voice. */
export function elevenVoice(voiceId: string) {
  return (
    process.env[`ELEVENLABS_VOICE_${voiceId.toUpperCase()}`] ||
    process.env.ELEVENLABS_VOICE_DEFAULT ||
    "21m00Tcm4TlvDq8ikWAM"
  );
}

/** Quick video uses uncompressed mono PCM so only the finished MP4 is lossy. */
export async function elevenNarration(text: string, voiceId: string, modelId: string): Promise<Buffer> {
  if (!hasElevenLabs()) throw new Error("Narration service disabled");
  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=pcm_24000`,
    {
      method: "POST",
      headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY!, "content-type": "application/json" },
      body: JSON.stringify({ text, model_id: modelId }),
      signal: AbortSignal.timeout(35000),
      redirect: "error",
      cache: "no-store",
    },
  );
  if (!response.ok || !/^(audio\/|application\/octet-stream)/i.test(response.headers.get("content-type") ?? "")) {
    throw new Error("Could not record narration");
  }
  const pcm = Buffer.from(await response.arrayBuffer());
  if (pcm.length < 4800 || pcm.length > 60 * 48000 || pcm.length % 2) throw new Error("Invalid recording");
  return pcm;
}

export type Speech = { audioDataUri: string | null; words: Word[]; seconds: number };

export async function synthesize(text: string, opts: { voiceId: string; speed: number; voiceTag?: string }): Promise<Speech> {
  const spoken = opts.voiceTag ? `${opts.voiceTag} ${text}` : text;
  if (!hasElevenLabs()) {
    const words = estimateWords(text, opts.speed);
    return { audioDataUri: null, words, seconds: words.length ? words[words.length - 1].end + 0.3 : 2 };
  }
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${elevenVoice(opts.voiceId)}/with-timestamps?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY!, "content-type": "application/json" },
      body: JSON.stringify({
        text: spoken,
        model_id: process.env.ELEVENLABS_MODEL_ID || "eleven_v3",
        voice_settings: { speed: Math.min(1.2, Math.max(0.7, opts.speed)) },
      }),
    },
  );
  if (!res.ok) throw new Error(`ElevenLabs failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  const json = (await res.json()) as {
    audio_base64: string;
    alignment: { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] } | null;
  };
  const words = json.alignment ? groupWords(json.alignment) : estimateWords(text, opts.speed);
  const last = json.alignment?.character_end_times_seconds.at(-1);
  return {
    audioDataUri: `data:audio/mpeg;base64,${json.audio_base64}`,
    words,
    seconds: last ?? (words.at(-1)?.end ?? 2),
  };
}

/** Groups character alignment into words, dropping bracketed audio tags like [sarcastic]. */
export function groupWords(a: { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] }): Word[] {
  const out: Word[] = [];
  let text = "";
  let start = 0;
  let end = 0;
  let inTag = false;
  const flush = () => {
    if (text.trim()) out.push({ text: text.trim(), start, end });
    text = "";
  };
  a.characters.forEach((ch, i) => {
    if (ch === "[") inTag = true;
    if (inTag) {
      if (ch === "]") inTag = false;
      return;
    }
    if (/\s/.test(ch)) return flush();
    if (!text) start = a.character_start_times_seconds[i];
    text += ch;
    end = a.character_end_times_seconds[i];
  });
  flush();
  return out;
}

/** Estimated timings (no audio): same model the canvas mock used. */
export function estimateWords(text: string, speed: number): Word[] {
  const per = 1 / (WORDS_PER_SECOND * speed);
  let t = 0.15;
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      const len = per * (0.7 + Math.min(w.length, 12) / 20);
      const pause = /[.!?]$/.test(w) ? per * 0.6 : /[,;:]$/.test(w) ? per * 0.3 : 0;
      const word = { text: w, start: t, end: t + len };
      t += len + pause;
      return word;
    });
}
