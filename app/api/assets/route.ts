import { z } from "zod";
import { prepareRun } from "@/lib/server/run-submission";
import type { AssetsRunInput, AssetsRunOutput } from "@/lib/inngest/functions";
import { StoryboardScene } from "@/lib/ai/schemas";
import { imageKey, voiceFor, voiceKey, type SceneAsset } from "@/lib/canvas/assets";
import { getOwnerId } from "@/lib/server/auth";
import { fail, json, parseBody } from "@/lib/server/http";
import { CharacterInput, ProjectId } from "@/lib/server/inputs";
import { store } from "@/lib/server/store";
import { assetsCost } from "@/lib/billing/pricing";

const Body = z.object({
  projectId: ProjectId,
  scriptRunId: z.string().uuid().optional(),
  expectedCost: z.number().int().nonnegative().optional(),
  character: CharacterInput,
  scenes: z
    .array(
      z.object({
        sceneId: z.string().min(1).max(64),
        dialogue: z.string().trim().min(1, "Every scene needs dialogue").max(1200),
        visual: z.string().max(1000).default(""),
        storyboard: StoryboardScene.nullable().default(null),
      }),
    )
    .min(2)
    .max(8),
  /** The last finished assets run of this project; its unchanged scenes are kept. */
  fromRunId: z.string().uuid().nullable().default(null),
  /** Scenes whose image the user wants re-made even though nothing changed. */
  redoImages: z.array(z.string().max(64)).max(8).default([]),
  /**
   * "changed" (default) makes every new or changed scene. "only-redo" makes just
   * the redoImages scenes (plus any scene that has no assets yet).
   */
  mode: z.enum(["changed", "only-redo"]).default("changed"),
});

/**
 * "Generate assets": a voice and an image per scene. Charges only for what is
 * made. Poll GET /api/runs/:runId; the output is { scenes: SceneAsset[] }.
 */
export async function POST(request: Request) {
  const userId = await getOwnerId();
  if (!userId) return fail(401, "Sign in to make videos.");
  const body = await parseBody(request, Body);
  if (body.error) return body.error;
  const { projectId, character, scenes, fromRunId, redoImages, mode } = body.data;
  if (character.kind === "custom" && !character.consent) return fail(400, "Confirm you have the rights to the character image.");
  if (new Set(scenes.map((s) => s.sceneId)).size !== scenes.length) return fail(400, "Scene ids must be unique.");
  const submission = await prepareRun(request, userId, "assets", body.data);
  if (submission instanceof Response) return submission;
  const project = await store.getProject(projectId);
  if (!project || project.userId !== userId) return fail(404, "Project not found. Write the script first.");

  const [script, latest] = await Promise.all([store.latestRun(projectId, "script"), store.latestRun(projectId, "assets")]);
  if (script?.status !== "done" || (body.data.scriptRunId && body.data.scriptRunId !== script.id)) {
    return fail(409, "The script changed or is still being written. Open the latest script first.");
  }
  if (latest && latest.status !== "done") {
    return await submission.replay() ?? fail(409, "Assets are already being made.");
  }

  // Only reuse assets we know were completed for this owner and project.
  const previous = new Map<string, SceneAsset>();
  if (fromRunId) {
    const prev = await store.getRun(fromRunId);
    if (!prev || prev.userId !== userId || prev.projectId !== projectId || prev.kind !== "assets" || prev.status !== "done") {
      return fail(404, "The previous assets were not found for this project.");
    }
    if (fromRunId !== latest?.id) return await submission.replay() ?? fail(409, "Newer assets are available. Open the latest version first.");
    for (const a of (prev.output as AssetsRunOutput).scenes) previous.set(a.sceneId, a);
  }

  const voice = voiceFor(character);
  const redo = new Set(redoImages);
  const plan = scenes.map((s) => {
    const old = previous.get(s.sceneId);
    const voiceChanged = !old || old.voiceKey !== voiceKey(s.dialogue, voice, s.storyboard?.voice_tag);
    const imageChanged = !old || old.imageKey !== imageKey(s.visual, s.storyboard, character);
    const onlyRedo = mode === "only-redo";
    return {
      ...s,
      makeVoice: !old || (voiceChanged && (!onlyRedo || redo.has(s.sceneId))),
      makeImage: !old || redo.has(s.sceneId) || (imageChanged && !onlyRedo),
    };
  });
  const voices = plan.filter((s) => s.makeVoice).length;
  const images = plan.filter((s) => s.makeImage).length;
  const cost = assetsCost(voices, images);
  if (body.data.expectedCost !== undefined && body.data.expectedCost !== cost) {
    return json({ error: "The asset cost changed. Review the new total before continuing.", code: "cost_changed", cost }, 409);
  }

  const reuse = Object.fromEntries(previous);
  const input: AssetsRunInput = { character, voice, scenes: plan, reuse };
  const what = [voices && `${voices} voice${voices > 1 ? "s" : ""}`, images && `${images} image${images > 1 ? "s" : ""}`].filter(Boolean).join(", ");
  // Reordering or removing scenes needs a new ordered snapshot but no provider work.
  const reused = voices || images ? undefined : {
    scenes: plan.map((s) => ({ ...reuse[s.sceneId], pauseAfterMs: s.storyboard?.pause_after_ms ?? reuse[s.sceneId].pauseAfterMs })),
  };
  return submission.submit({
    input: { ...input, scriptRunId: script.id },
    cost, reason: `Assets: ${what}`, counts: { voices, images }, reused,
  });
}
