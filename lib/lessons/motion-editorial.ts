import { sceneArtwork } from "./art";
import { circle, escapeText, group, line, opacity, path, rect } from "./art-tools";
import { spokenBeats } from "./motion-focus";
import type { Cue } from "./media-speech";
import type { Lesson, LessonScene } from "./types";
import { lessonPalette } from "./visual-themes";

type Draw = (frame: number) => string;
type Asset = { scene: LessonScene; labels: string[]; cue: (layer: number, fallback: number, low: number) => number };
const width = 1080;
const height = 1396; // The full picture above the reserved caption band.
const palette = lessonPalette("parchment");
const [rust, green] = palette.accents;
const [peach, leaf] = palette.fills;
const { background: paper, center: cream, text: ink, rule } = palette;
const serif = "Georgia,DejaVu Serif,serif";
const sans = "Avenir Next,DejaVu Sans,sans-serif";

function type(text: string, x: number, y: number, size: number, color: string, max: number, display = false) {
  const font = display ? serif : sans;
  // A conservative fallback width also leaves room for a different font
  // on the render worker. Authored line breaks stay in the scene.
  const fit = Math.min(size, max / Math.max(1, [...text].length * (display ? .64 : .62)));
  return `<text x="${x}" y="${y}" fill="${color}" font-family="${font}" font-size="${fit}" font-weight="${display ? 400 : 700}">${escapeText(text)}</text>`;
}

const ease = (frame: number, start: number, duration: number) => {
  const t = Math.max(0, Math.min(1, (frame - start) / duration));
  return t * t * (3 - 2 * t);
};

function from(content: string, t: number, dx = 0, dy = 0, angle = 0) {
  return t ? opacity(t, group(content, (1 - t) * dx, (1 - t) * dy, 1, (1 - t) * angle)) : "";
}

function intro({ scene, labels, cue }: Asset, title: string): Draw {
  const first = cue(0, 33, 16);
  const second = cue(1, 94, first + 22);
  const subject = title.match(/^How (.+) Works(?::|$)/i)?.[1] ?? title.split(":")[0];
  const heading = type(subject, 75, 608, 246, cream, 922, true);
  const top = type(scene.heading.toUpperCase(), 84, 190, 36, peach, 860);
  return f => {
    const opening = ease(f, -3, 24);
    const track = ease(f, first, 19);
    const reveal = ease(f, second - 11, 28);
    const outgoing = track * (1 - Math.min(1, 2 * reveal));
    const incoming = Math.max(0, 2 * reveal - 1);
    const bandTop = 775 - 160 * reveal;
    return rect(0, 0, width, height, 0, ink) + top +
      from(heading, opening, 0, 65) +
      rect(0, bandTop, width, height - bandTop, 0, peach) +
      from(type(labels[0], 84, bandTop + 112, 42, rust, 890), outgoing, -38) +
      from(type(labels[1], 79, bandTop + 242, 112, ink, 910, true), outgoing, 0, 54) +
      from(type(labels[2], 84, bandTop + 112, 42, rust, 890) +
        type(labels[3], 79, bandTop + 280, 152, ink, 920, true), incoming, 0, 104) +
      line(`M84 ${bandTop + 147}H${84 + 563 * Math.max(track, reveal)}`, rust, 3);
  };
}

function distinction({ scene, labels, cue }: Asset): Draw {
  const second = cue(1, 70, 33);
  const row = (i: number, y: number, color: string, accent: string) =>
    rect(68, y - 173, 944, 323, 0, color) +
    type(labels[i], 118, y - 59, 48, accent, 830) +
    type(labels[i + 1], 111, y + 79, 118, ink, 840, true);
  return f => {
    const a = ease(f, -6, 25);
    const b = ease(f, second - 8, 28);
    return rect(0, 0, width, height, 0, cream) +
      type(scene.heading.toUpperCase(), 83, 180, 37, green, 912) +
      from(row(0, 532, paper, rust), a, -126) +
      line(`M${83 + 720 * (1 - b)} 758H997`, rule, 3) +
      from(row(2, 1015, leaf, green), b, 124);
  };
}

function practice({ labels, cue }: Asset): Draw {
  const stages = labels.slice(1).map((_, i) => cue(i + 1, 24 + i * 36, i * 12 + 8));
  const tops = [551, 835, 1120];
  return f => {
    const heading = type(labels[0], 81, 291, 145, ink, 925, true);
    return rect(0, 0, width, height, 0, paper) + from(heading, ease(f, -6, 22), 0, 52) +
      line("M86 336H973", rule, 3) +
      labels.slice(1).map((label, i) => {
        const y = tops[i];
        const t = ease(f, stages[i] - 3, 22);
        const accent = i === 1 ? rust : green;
        return t ? line(`M105 ${y - 85}V${y - 85 + 85 * t}`, accent, 4) +
          circle(105, y - 87, 9, accent) +
          from(type(label, 155, y, i === 1 ? 115 : 95, ink, 838, true), t, 0, 56) +
          (i === 1 ? line(`M157 ${y + 40}H${157 + 690 * t}`, accent, 7) : "") : "";
      }).join("");
  };
}

function example({ scene, labels, cue }: Asset): Draw {
  const first = cue(1, 43, 14);
  const second = cue(2, 102, first + 21);
  const third = cue(3, 136, second + 18);
  const exampleHasQualifier = /\bhypothetical\b/i.test(scene.heading);
  const subject = exampleHasQualifier ? labels[0].replace(/^Hypothetical /i, "") : labels[0];
  return f => {
    const a = ease(f, first - 5, 27);
    const b = ease(f, second - 7, 30);
    const panel = (label: string, y: number, color: string, accent: string) =>
      path(`M131 ${y}H1004L972 ${y + 205}H107Z`, color) +
      line(`M153 ${y + 36}V${y + 168}`, accent, 5) +
      type(label, 185, y + 131, 100, ink, 742, true);
    return rect(0, 0, width, height, 0, cream) +
      rect(0, 0, width, 346, 0, green) +
      type(scene.heading.toUpperCase(), 83, 137, 34, cream, 894) +
      from(type(subject, 80, 269, 125, cream, 920, true), ease(f, -5, 21), 0, 42) +
      from(panel(labels[1], 471, peach, rust), a, -121, 29, -2) +
      from(panel(labels[2], 753, leaf, green), b, 126, 32, 2) +
      (labels[3] ? from(type(labels[3], 160, 1144, 92, green, 785, true), ease(f, third - 3, 22), 0, 42) : "");
  };
}

function ending({ labels, cue }: Asset): Draw {
  const qualification = cue(1, 85, 34);
  return f => {
    const a = ease(f, -4, 27);
    const b = ease(f, qualification - 10, 24);
    return rect(0, 0, width, height, 0, green) +
      from(type(labels[0].toUpperCase(), 83, 305, 42, leaf, 936) +
        type(labels[1], 76, 571, 164, cream, 930, true), a, 0, 91) +
      line(`M85 695H${85 + 904 * a}`, leaf, 3) +
      from(type(labels[2].toUpperCase(), 83, 882, 42, leaf, 936) +
        type(labels[3], 76, 1065, 137, cream, 928, true), b, 0, 54);
  };
}

/** A typography-led essay for a supported, non-quiz storyboard. Work on
 * the existing word clock and use only the writer's own diagram labels. */
export function editorialFilm(lesson: Lesson, voices: {frames: number; words?: Cue[]}[]): Draw[] | undefined {
  const shape = ["compare", "compare", "core", "core", "compare"];
  if (lesson.theme !== "parchment" || lesson.scenes.length !== shape.length ||
      lesson.scenes.some((scene, i) => !scene.visual.startsWith(shape[i] + "|") ||
        scene.narration.includes("?") || !voices[i]?.words || voices[i].frames < 108)) return;
  const illustrations = lesson.scenes.map((_, i) => sceneArtwork(lesson, i));
  if (illustrations.some(art => !art.focus)) return;
  const assets = lesson.scenes.map((scene, i): Asset => {
    const {frames, words} = voices[i];
    const beats = spokenBeats(illustrations[i].focus!, words!);
    return {
      scene,
      labels: scene.visual.split("|").slice(1),
      cue: (layer, fallback, low) =>
        Math.max(low, Math.min(frames - 28, beats.find(beat => beat.layer === layer)?.start ?? fallback)),
    };
  });
  const shots = [
    intro(assets[0], lesson.title),
    distinction(assets[1]),
    practice(assets[2]),
    example(assets[3]),
    ending(assets[4]),
  ];
  return shots.map((draw, index) => {
    if (index !== 1 && index !== 4) return draw;
    // Pull the next page over the opener, and let the example's green
    // header extend into the outro. The other two cuts land directly.
    const previous = shots[index - 1](voices[index - 1].frames - 1);
    const duration = index === 1 ? 14 : 16;
    return frame => {
      if (frame >= duration) return draw(frame);
      const t = ease(frame, -1, duration);
      const clip = index === 1 ? rect(0, height * (1 - t), width, height * t, 0, cream) :
        rect(0, 0, width, 346 + (height - 346) * t, 0, green);
      const plate = index === 1 ? cream : green;
      const incoming = opacity(t * t, draw(frame));
      return previous + `<clipPath id="essay-wipe">${clip}</clipPath><g clip-path="url(#essay-wipe)">` +
        rect(0, 0, width, height, 0, plate) + incoming + "</g>";
    };
  });
}
