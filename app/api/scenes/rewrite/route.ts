import { z } from "zod";
import { rewriteScene } from "@/lib/ai/agents/storyboard";
import { characterBible } from "@/lib/ai/playbook";
import { RefusalError } from "@/lib/ai/claude";
import type { FactSheet, ScriptDraft } from "@/lib/ai/schemas";
import { getOwnerId } from "@/lib/server/auth";
import { fail, json, parseBody } from "@/lib/server/http";
import { ProjectId } from "@/lib/server/inputs";
import { store } from "@/lib/server/store";
import type { Brief } from "@/lib/canvas/types";

export const maxDuration = 60;

const Body = z.object({
  projectId: ProjectId,
  sceneId: z.string().min(1).max(64),
  instruction: z.string().trim().max(400).default(""),
  /** The canvas's current dialogue per scene, so local edits are respected. */
  dialogues: z.array(z.object({ sceneId: z.string().max(64), dialogue: z.string().max(1200) })).max(8).default([]),
});

/**
 * Rewrites one scene's text in place (a short call, so it runs inline rather
 * than through Inngest). Same scene id, beat and word budget; hand-offs kept.
 */
export async function POST(request: Request) {
  const userId = await getOwnerId();
  if (!userId) return fail(401, "Sign in first.");
  const body = await parseBody(request, Body);
  if (body.error) return body.error;
  const { projectId, sceneId, instruction, dialogues } = body.data;
  const project = await store.getProject(projectId);
  if (!project || project.userId !== userId) return fail(404, "Project not found.");
  const script = project.script as ScriptDraft | null;
  if (!script) return fail(409, "Write the script first.");
  const edits = new Map(dialogues.map((d) => [d.sceneId, d.dialogue]));
  const current: ScriptDraft = {
    ...script,
    scenes: script.scenes.map((s) => ({ ...s, dialogue: edits.get(s.scene_id) ?? s.dialogue })),
  };
  const brief = project.brief as Brief;
  try {
    const result = await rewriteScene(
      { topic: brief.topic, duration: brief.duration, tone: brief.tone, character: characterBible(project.character as never) },
      project.factSheet as FactSheet | null,
      current,
      sceneId,
      instruction,
      { userId },
    );
    await store.updateProject(projectId, {
      script: { ...current, scenes: current.scenes.map((s) => (s.scene_id === sceneId ? result.scene : s)) },
    });
    return json(result);
  } catch (error) {
    if (error instanceof RefusalError) return fail(422, "That rewrite was declined. Try a different instruction.");
    if (error instanceof Error && error.message.startsWith("Unknown scene")) return fail(404, error.message);
    console.error("[vidlash] scene rewrite failed", error);
    return fail(502, "The rewrite failed. Try again.");
  }
}
