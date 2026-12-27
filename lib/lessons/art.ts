import sharp from "sharp";
import type { Lesson } from "./types";
import { diagramArtwork, type Artwork } from "./art-diagrams";
import { rainbow, thunder } from "./art-sky";
import { heat, bread } from "./art-materials";
import { svg } from "./art-tools";
import { lessonPalette } from "./visual-themes";

const series = { rainbow, thunder, heat, bread };

// Each layer adds one explanatory detail. The poster displays the complete scene.
export function sceneArtwork(lesson: Lesson, index: number): Artwork {
  const scene = lesson.scenes[index];
  if (!scene) throw new Error("No lesson scene for this illustration.");
  const curated = /^(rainbow|thunder|heat|bread)\|([1-6])$/.exec(scene.visual);
  if (curated) {
    const drawing = series[curated[1] as keyof typeof series](Number(curated[2]));
    return { layers: Array.isArray(drawing) ? drawing : [drawing], palette: lessonPalette() };
  }
  const context = lesson.scenes.map((s) => s.narration).join(" ");
  return diagramArtwork(scene, index, context, lessonPalette(lesson.theme));
}

export function artSteps(lesson: Lesson, index: number) {
  return sceneArtwork(lesson, index).layers.length;
}

/** Render a closed set of local diagrams, with no external requests or raw SVG input. */
export async function sceneArt(lesson: Lesson, index: number, step?: number): Promise<Buffer> {
  const { layers: artwork, palette } = sceneArtwork(lesson, index);
  const drawing = artwork
    .slice(0, step === undefined ? undefined : step + 1)
    .join("");
  return sharp(Buffer.from(svg(drawing, false, palette)))
    .removeAlpha()
    .png()
    .toBuffer();
}
