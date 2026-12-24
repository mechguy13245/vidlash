import sharp from "sharp";
import { artSteps, sceneArt } from "./art";
import { label, rect, svg } from "./art-tools";
import { FPS, type Voice } from "./media-speech";
import { captionPages, createCaptionRenderer } from "./captions";
import { DEFAULT_CAPTION_STYLE, type CaptionStyle } from "./caption-styles";
import { motionShot, timedSteps, type MotionShot } from "./motion";
import type { Lesson } from "./types";
import { lessonPalette } from "./visual-themes";

export const WIDTH = 1080;
export const HEIGHT = 1920;
const HEADER = 316;
const raw = { width: WIDTH, height: WIDTH, channels: 3 as const };

function band(height: number, content: string, color: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}">
    ${rect(0, 0, WIDTH, height, 0, color)}${content}</svg>`;
  return sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer();
}

// Older lessons sometimes used a fixed-length prefix of the prompt as
// their first heading. Mark that abbreviation and never show half a word.
function displayHeading(lesson: Lesson, index: number) {
  const { heading } = lesson.scenes[index];
  if (index || heading.length < 48 || lesson.title === heading || !lesson.title.startsWith(heading))
    return heading;
  const prefix = heading
    .slice(0, 44)
    .replace(/\s+\S*$/, "")
    .replace(/(?:\s+(?:a|an|the|to|from|and|or|for|of|in|on|with))+$/i, "");
  return prefix.includes(" ") ? prefix + "…" : lesson.title.split(/\s+/)[0];
}

export function revealFrames(length: number, count: number, opening: boolean) {
  // Give the opening comparison both sides quickly. In later scenes,
  // introduce details one at a time, then leave the full drawing to study.
  const interval = Math.min((0.8 * (length - 1)) / count, FPS * 2.6);
  return Array.from({ length: count }, (_, i) =>
    Math.round(i === 0 ? 0 : (opening ? Math.min(interval, FPS) : interval) + (i - 1) * interval),
  );
}

function camera(pictures: Buffer[], length: number, reverse: boolean, starts: number[]) {
  let previous: { source: Buffer; edge: number; pixels: Promise<Buffer> } | undefined;
  return (frame: number) => {
    const t = frame / Math.max(1, length - 1);
    const step = starts.findLastIndex((at) => at <= frame);
    let source = pictures[step];
    // Only blend pixels that belong to a new diagram layer. The camera
    // transform is shared, so existing text and lines stay registered.
    if (step > 0) {
      const fade = Math.min(6, (starts[step + 1] ?? length) - starts[step]);
      const elapsed = frame - starts[step] + 1;
      if (elapsed < fade) {
        const alpha = Math.round(256 * (1 - (1 - elapsed / fade) ** 2));
        const before = pictures[step - 1];
        const mixed = Buffer.allocUnsafe(source.length);
        for (let i = 0; i < mixed.length; i++) {
          mixed[i] = before[i] + (((source[i] - before[i]) * alpha + 128) >> 8);
        }
        source = mixed;
      }
    }
    const edge = Math.round(31 * (reverse ? 1 - t : t));
    if (previous?.source === source && previous.edge === edge) return previous.pixels;
    const pixels = !edge
      ? Promise.resolve(source)
      : sharp(source, { raw })
          .resize(WIDTH + 2 * edge, WIDTH + 2 * edge, { kernel: "linear" })
          .extract({ left: edge, top: edge, width: WIDTH, height: WIDTH })
          .raw()
          .toBuffer();
    previous = { source, edge, pixels };
    return pixels;
  };
}

// Cache only consecutive identical holds. At 3.5 MB per image, retaining
// every drawing would exhaust a worker before the end of one lesson.
function animated(shot: MotionShot) {
  let last: { content: string; pixels: Promise<Buffer> } | undefined;
  return (frame: number) => {
    const content = shot.draw(frame);
    if (last?.content === content) return last.pixels;
    const pixels = sharp(Buffer.from(svg(content, true)))
      .removeAlpha()
      .raw()
      .toBuffer();
    last = { content, pixels };
    return pixels;
  };
}

type Timing = Pick<Voice, "cues" | "frames"> & Partial<Pick<Voice, "words">>;
async function illustration(lesson: Lesson, index: number, voice: Timing, shot?: MotionShot) {
  if (shot) return animated(shot);
  const pictures = await Promise.all(
    Array.from({ length: artSteps(lesson, index) }, async (_, step) =>
      sharp(await sceneArt(lesson, index, step))
        .resize(WIDTH, WIDTH)
        .removeAlpha()
        .raw()
        .toBuffer(),
    ),
  );
  const starts = timedSteps(
    lesson.scenes[index].visual,
    lesson.scenes[index].visual.startsWith("pizza|") ? captionPages(voice, "classic").flatMap(page => page.tokens) : voice.cues,
    revealFrames(voice.frames, pictures.length, index === 0),
    voice.frames,
  );
  return camera(pictures, voice.frames, index % 2 === 1, starts);
}

export async function* frames(
  lesson: Lesson,
  voices: Timing[],
  savePoster: (pixels: Buffer) => Promise<void>,
  progress: (scene: number) => Promise<void>,
  captionStyle: CaptionStyle = DEFAULT_CAPTION_STYLE,
) {
  const palette = lessonPalette(lesson.theme);
  for (const index of lesson.scenes.keys()) {
    await progress(index);
    const voice = voices[index];
    const shot = motionShot(lesson, index, voice.cues, voice.frames);
    const background = palette.light ? palette.background : shot?.background ?? palette.background;
    const heading = shot?.heading ?? displayHeading(lesson, index);
    const top = await band(HEADER, label(heading, 509, 190, 862, 85, palette.text, true), background);
    const artwork = await illustration(lesson, index, voice, shot);
    const captionAt = createCaptionRenderer(voice, captionStyle, background, palette);
    // The three regions are disjoint even during entrance animations. The
    // poster is exactly the first frame, including unanswered predictions.
    for (let start = 0; start < voice.frames; start += 4) {
      const batch = await Promise.all(
        Array.from({ length: Math.min(4, voice.frames - start) }, (_, j) => artwork(start + j)),
      );
      for (const [j, art] of batch.entries()) {
        const caption = await captionAt(start + j);
        if (!index && !start && !j) await savePoster(Buffer.concat([top, art, caption]));
        yield top;
        yield art;
        yield caption;
      }
    }
  }
}
