import { lengthIssue } from "@/lib/lessons/messages";
import { MAX_SCENES, MIN_SCENES } from "./presets";
import type { Scene } from "./types";

export function sceneIssues(scene: Pick<Scene, "dialogue" | "visual">, local: boolean) {
  const dialogue = !scene.dialogue.trim()
    ? "Add narration or remove this scene."
    : lengthIssue(scene.dialogue, 1200, "narration");
  const visual = lengthIssue(scene.visual ?? "", local ? 60 : 1000, local ? "heading" : "visual cue");
  return { dialogue, visual };
}

export function scriptIssue(scenes: Scene[], local: boolean) {
  if (scenes.length < MIN_SCENES || scenes.length > MAX_SCENES) {
    return `Use ${MIN_SCENES}–${MAX_SCENES} scenes in the script.`;
  }
  for (const [index, scene] of scenes.entries()) {
    const { dialogue, visual } = sceneIssues(scene, local);
    if (dialogue || visual) return `Scene ${index + 1} · ${dialogue || visual}`;
  }
  return "";
}
