import { hash } from "./hash";
import type { Character, Word } from "./types";

/**
 * Assets are the voice and image of each scene, made in the Assets step before
 * the final render. Each asset remembers the inputs it was made from (as a
 * key), so the canvas and the server agree on which scenes changed since.
 */
export type SceneAsset = {
  sceneId: string;
  image: string;
  audioUrl: string | null;
  words: Word[];
  seconds: number;
  /** From the storyboard when the assets were made. */
  pauseAfterMs: number;
  showCharacter: boolean;
  voiceKey: string;
  imageKey: string;
};

export function characterKey(character: Character) {
  return character.kind === "preset" ? character.presetId : `custom:${character.name}:${character.image.length}:${hash(character.image)}`;
}

/** The voice depends on the line and who says it. */
export function voiceKey(dialogue: string, voiceId: string) {
  return String(hash(`${voiceId}§${dialogue.trim()}`));
}

/** The image depends on the visual idea, its storyboard row and the character. */
export function imageKey(visual: string, storyboard: unknown, character: Character) {
  return String(hash(`${characterKey(character)}§${visual.trim()}§${storyboard ? stable(storyboard) : ""}`));
}

/** JSON with sorted keys, so the same object always gives the same key. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v ?? null);
}
