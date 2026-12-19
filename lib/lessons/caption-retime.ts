import { FPS, type Cue } from "./media-speech";
import type { Lesson } from "./types";

// Only parse sidecars emitted by webVtt(). Each phrase belongs to exactly
// one scene. Rebuild the frame clock without synthesizing any narration.
export function originalTiming(lesson: Lesson, vtt: string) {
  const invalid = () => new Error("Original captions do not match this lesson.");
  const frame = (value: string) => {
    if (!/^\d{2}:[0-5]\d:[0-5]\d\.\d{3}$/.test(value)) throw invalid();
    const [h, m, s] = value.split(":").map(Number);
    return Math.round((3600 * h + 60 * m + s) * FPS);
  };
  const [header, ...entries] = vtt.trim().split("\n\n");
  if (header !== "WEBVTT") throw invalid();
  let offset = 0,
    i = 0;
  const timeline = lesson.scenes.map((scene) => {
    const cues: Cue[] = [];
    const spoken = scene.narration.trim().replace(/\s+/g, " ");
    let covered = "",
      frames = 0;
    while (covered !== spoken) {
      if (i >= entries.length) throw invalid();
      const [range, raw, ...other] = entries[i++].split("\n");
      if (!raw || other.length) throw invalid();
      const [start, end] = range.split(" --> ").map(frame);
      if (start !== offset + frames || !(end > start) || end > FPS * 600) throw invalid();
      const text = raw.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
      covered += (covered ? " " : "") + text;
      if (!spoken.startsWith(covered)) throw invalid();
      cues.push({ start: frames, end: end - offset, text });
      frames = end - offset;
    }
    if (!frames) throw invalid();
    offset += frames;
    return { frames, cues };
  });
  if (i !== entries.length) throw invalid();
  return timeline;
}
