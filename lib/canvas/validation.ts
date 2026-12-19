import { lengthIssue } from "@/lib/lessons/messages";
import type { Scene } from "./types";

export function sceneIssues(scene: Pick<Scene, "dialogue" | "visual">, local: boolean) {
  const dialogue = !scene.dialogue.trim()
    ? "Add narration or remove this scene."
    : lengthIssue(scene.dialogue, 1200, "narration");
  const visual = lengthIssue(scene.visual ?? "", local ? 60 : 1000, local ? "heading" : "visual cue");
  return { dialogue, visual };
}

export function scriptIssue(scenes: Scene[], local: boolean) {
  for (const [index, scene] of scenes.entries()) {
    const { dialogue, visual } = sceneIssues(scene, local);
    if (dialogue || visual) return `Scene ${index + 1} · ${dialogue || visual}`;
  }
  return "";
}
