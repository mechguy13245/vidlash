import type { Cue } from "./media-speech";

export function progress(frame: number, start: number, duration: number) {
  const t = Math.min(1, Math.max(0, (frame - start) / Math.max(1, duration)));
  return t * t * (3 - 2 * t);
}

export function clock(cues: Cue[], length: number) {
  return (words: RegExp, fallback = 0) =>
    cues.find((c) => words.test(c.text))?.start ?? Math.floor(length * fallback);
}
