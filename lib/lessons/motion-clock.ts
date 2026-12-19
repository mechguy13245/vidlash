import { circle, cyan, gold, group, ink, label, line, opacity, path, rect, repeat, white } from "./art-tools";
import type { Cue } from "./media-speech";
import type { MotionShot } from "./motion";
import type { Lesson } from "./types";

export function progress(frame: number, start: number, duration: number) {
  const t = Math.min(1, Math.max(0, (frame - start) / Math.max(1, duration)));
  return t * t * (3 - 2 * t);
}

export function clock(cues: Cue[], length: number) {
  return (words: RegExp, fallback = 0) =>
    cues.find((c) => words.test(c.text))?.start ?? Math.floor(length * fallback);
}

const hours = "twelve one two three four five six seven eight nine ten eleven".split(" ");
const hour = `(?:${hours.join("|")}|1[0-2]|[1-9])`;
const offsets: Record<string, number> = {
  "quarter to": -15,
  "o'clock": 0,
  "quarter past": 15,
  fifteen: 15,
  "half past": 30,
  thirty: 30,
  "forty five": 45,
};
const reading = new RegExp(
  String.raw`\b(?:(\d+):(\d+)|(quarter to|quarter past|half past) (${hour})|(${hour}) (o'clock|fifteen|thirty|forty five))\b` +
    // Avoid partial readings such as "two thirty-five" or "two fifteen-minute intervals".
    String.raw`(?![- ](?:${hour}|minutes?|seconds?)\b)`,
  "g",
);

// Normalize equivalent readings to minutes on a twelve-hour dial. Never
// infer the time from which numerals the hands point at.
function readings(text: string) {
  const words = text.toLowerCase().replaceAll("’", "'").replaceAll("forty-five", "forty five");
  return Array.from(words.matchAll(reading), ([, h, m, before, next, current, after]) => {
    if (h) {
      if (!/^(?:0?[1-9]|1[0-2])$/.test(h) || !/^[0-5]\d$/.test(m)) return NaN;
      return (+h % 12) * 60 + +m;
    }
    const name = next ?? current;
    const hourValue = Number(name) || hours.indexOf(name);
    return (hourValue * 60 + offsets[before ?? after] + 720) % 720;
  });
}

function dial() {
  return (
    circle(0, 0, 396, "#193855", "#426888", 9) +
    circle(0, 0, 374, "url(#backdrop)", ink, 7) +
    repeat(60, (i) =>
      group(i % 5 ? line("M0 -358v10", "#7ca3ba", 5) : line("M0 -358v23", white, 10), 0, 0, 1, i * 6),
    ) +
    repeat(12, (i) => {
      const angle = (Math.PI * i) / 6;
      return label(String(i || 12), 290 * Math.sin(angle), -290 * Math.cos(angle), 91, 61);
    })
  );
}

export function analogueClock(
  lesson: Lesson,
  index: number,
  cues: Cue[],
  length: number,
): MotionShot | undefined {
  const scene = lesson.scenes[index];
  if (!/^(?:core|compare|flow)\|/.test(scene.visual)) return;
  const text = [scene.heading, scene.narration, scene.visual].join("|");
  if (/\?|\d+:\d+:|\b(?:guess|predict|choose|or|digital|ratio|timer|wrong|incorrect)\b/i.test(text)) return;
  const negative = /\b(?:not|never)\b|n['’]t\b/i;
  if (text.split(/[.!|]/).some((part) => negative.test(part) && readings(part).length)) return;
  const topic = [lesson.title, ...lesson.scenes.map((s) => s.narration), text].join(" ");
  if (!/\b(?:(?:hour|minute) hands?|analogue? clock|clock face)\b/i.test(topic)) return;
  const [time] = readings(scene.narration);
  if (time === undefined || readings(text).some((t) => t !== time)) return;

  // A reading can span two captions. Wait for the last word of the
  // first complete reading before showing either hand or the answer.
  let phrase = "";
  const reveal = cues.find((cue) => {
    phrase += " " + cue.text;
    return readings(phrase).includes(time);
  });
  if (!reveal) return;
  const face = dial();
  const minute = time % 60;
  const duration = Math.min(36, (length - reveal.start) * 0.7);
  const readout =
    label(String(Math.floor(time / 60) || 12), 400, 913, 170, 106, gold) +
    label(":", 510, 908, 62, 94) +
    label(String(minute).padStart(2, "0"), 620, 913, 170, 106, cyan);
  return {
    kind: "clock",
    background: ink,
    heading: "Reading the clock",
    draw(frame) {
      const t = progress(frame, reveal.start, duration);
      // Grow in place so even the entrance never displays a different time.
      const hands = t
        ? group(path("M-22 0L-18 -145L0 -179L18 -145L22 0Z", gold, ink, 6), 0, 0, Math.min(1, 3 * t), time / 2) +
          group(path("M-9 0L-9 -212L0 -247L9 -212L9 0Z", cyan, ink, 5), 0, 0, Math.min(1, 2 * t), minute * 6) +
          `<g transform="rotate(-90)" stroke-dasharray="${(2 * Math.PI * 385 * minute * t) / 60} 2500">` +
          circle(0, 0, 385, "none", cyan, 10) + "</g>"
        : "";
      return (
        rect(0, 0, 1080, 1080, 0, ink) +
        group(face + hands + circle(0, 0, 25, white, ink, 7) + circle(0, 0, 9, ink), 510, 424) +
        label("Hour", 400, 1015, 184, 44, gold) +
        label("Minutes", 620, 1015, 204, 44, cyan) +
        (t ? opacity(Math.min(1, 2 * t), readout) : "")
      );
    },
  };
}
