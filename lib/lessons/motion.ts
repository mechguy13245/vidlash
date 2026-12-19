import { cardinal } from "./subtraction";
import { refraction } from "./motion-refraction";
import { atlas } from "./motion-atlas";
import { analogueClock } from "./motion-clock";
import { experiment, statistics } from "./motion-lab";
import { orbit, printing } from "./motion-stories";
import type { Cue } from "./media-speech";
import type { Lesson } from "./types";

export type MotionShot = {
  kind: string;
  background: string;
  heading: string;
  draw: (frame: number) => string;
};

// Interpret the whole storyboard. An object's state can survive a cut from
// setup to prediction to explanation. A choice always outranks subject hints.
export function motionShot(
  lesson: Lesson,
  index: number,
  cues: Cue[],
  length: number,
): MotionShot | undefined {
  // Freeform script text is never parsed as a drawing command.
  const scene = lesson.scenes[index];
  if (!scene || /^(pizza|glass|boat|moon)\|/.test(scene.visual)) return;
  const light = refraction(lesson, index, cues, length);
  if (light) return light;
  if (!/^(?:shadow|numberline|perspective|choice|flow|core|compare)\|/.test(scene.visual)) return;
  const shadow = experiment(lesson, index, cues, length);
  if (shadow) return shadow;
  if (scene.visual.startsWith("choice|")) return;
  return (
    statistics(lesson, index, cues, length) ??
    atlas(lesson, index, cues, length) ??
    orbit(lesson, index, cues, length) ??
    printing(lesson, index, cues, length) ??
    analogueClock(lesson, index, cues, length)
  );
}

// The generic flow chart has one layer per label. Other artwork can have
// extra layers, so do not infer a label-to-layer correspondence from its topic.
export function timedSteps(visual: string, cues: Cue[], defaults: number[], length: number) {
  const [kind, ...labels] = visual.split("|");
  if (kind === "pizza" && labels[2] === "count") {
    const count = Number(labels[0]) - Number(labels[1]);
    if (!count || defaults.length !== count + 2) return defaults;
    const starts = [0];
    for (const cue of cues) {
      if (cue.text.toLowerCase().replace(/[^a-z]/g, "") === cardinal[starts.length])
        starts.push(cue.start);
      if (starts.length === count + 1 && cue.end < length)
        return [...starts, cue.end];
    }
    return defaults;
  }
  if (kind !== "flow" || labels.length !== defaults.length || length < labels.length * 6) return defaults;
  const starts = [0];
  for (let i = 1; i < labels.length; i++) {
    const terms = labels[i]
      .toLowerCase()
      .match(/[a-z]{4,}|\d+/g)
      ?.filter((t) => !["with", "from", "this", "into", "that", "then", "each", "your", "they"].includes(t));
    const earliest = starts[i - 1] + 6;
    const latest = length - (labels.length - i) * 6;
    const cue = cues.find(
      (c) =>
        c.start >= earliest &&
        c.start <= latest &&
        c.text
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .some((word) => terms?.includes(word)),
    );
    starts.push(Math.max(earliest, Math.min(latest, cue?.start ?? defaults[i])));
  }
  return starts;
}
