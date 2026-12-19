import { hash } from "./hash";
import type { StoryboardScene } from "@/lib/ai/schemas";
import { PRESETS } from "./presets";
import type { Character, Voice, Word } from "./types";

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

/** Voice selection is fixed per character in both the studio and the worker. */
export function voiceFor(character: Character): Voice {
  const preset = character.kind === "preset" ? PRESETS.find((p) => p.id === character.presetId) : undefined;
  return { voiceId: preset?.voiceId ?? "narrator", speed: 1, emotion: "upbeat" };
}

/** Old keys lacked speed and direction. A version mismatch requires a fresh clip. */
export function voiceKey(dialogue: string, voice: Pick<Voice, "voiceId" | "speed">, voiceTag = "") {
  return "v2:" + hash(JSON.stringify([voice.voiceId, voice.speed, voiceTag, dialogue.trim()]));
}

/** Mirror the inputs to renderPrompt. Re-timing and voice directions never repaint a scene. */
export function imageKey(visual: string, row: StoryboardScene | null, character: Character) {
  const shot = row && [
    row.shot_type, row.camera_move, row.subject, row.action, row.setting, row.show_character,
    row.show_character ? row.emotion : null,
  ];
  return "i2:" + hash(JSON.stringify([characterKey(character), visual.trim(), shot]));
}
