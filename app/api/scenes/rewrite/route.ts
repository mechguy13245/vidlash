import { z } from "zod";
import { LessonError, writeLesson } from "@/lib/lessons/author";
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
    if (process.env.VIDLASH_OFFLINE === "1") {
      const i=current.scenes.findIndex(s=>s.scene_id===sceneId);
      if(i<0) return fail(404,"Scene not found.");
      const parent={
        title:script.title,mode:"notes" as const,sources:[],
        scenes:current.scenes.map(s=>({heading:s.on_screen_text,narration:s.dialogue,visual:s.visual_idea})),
      };
      const edited=await writeLesson({
        id:crypto.randomUUID(),duration:brief.duration,
        prompt:"Revise scene "+(i+1)+". "+(instruction || "Make the explanation easier to understand."),
      },parent);
      const {toScript}=await import("@/lib/server/local-studio");
      const { dialogue,visual_idea,on_screen_text,caption_emphasis }=toScript(edited).scenes[i];
      const scene={...current.scenes[i],dialogue,visual_idea,on_screen_text,caption_emphasis};
      current.scenes[i]=scene;
      await store.updateProject(projectId,{script:current});
      return json({scene,issues:[]});
    }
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
    if (error instanceof LessonError) return fail(error.status,error.message);
    if (error instanceof RefusalError) return fail(422, "That rewrite was declined. Try a different instruction.");
    if (error instanceof Error && error.message.startsWith("Unknown scene")) return fail(404, error.message);
    console.error("[vidlash] scene rewrite failed", error);
    return fail(502, "The rewrite failed. Try again.");
  }
}
