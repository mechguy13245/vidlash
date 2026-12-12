import { z } from "zod";
import { inngest, EVENTS } from "@/lib/inngest/client";
import type { AssetsRunInput, AssetsRunOutput } from "@/lib/inngest/functions";
import { StoryboardScene } from "@/lib/ai/schemas";
import { PRESETS } from "@/lib/canvas/presets";
import { imageKey, voiceKey, type SceneAsset } from "@/lib/canvas/assets";
import type { Character, Voice } from "@/lib/canvas/types";
import { getOwnerId } from "@/lib/server/auth";
import { fail, inngestUnavailable, json, parseBody } from "@/lib/server/http";
import { CharacterInput, ProjectId } from "@/lib/server/inputs";
import { store } from "@/lib/server/store";
import { chargeRun, refundRun } from "@/lib/server/credits";
import { assetsCost } from "@/lib/billing/pricing";

const Body = z.object({
  projectId: ProjectId,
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

/** Each character has a fixed voice; the user never picks one. */
function voiceFor(character: Character): Voice {
  const preset = character.kind === "preset" ? PRESETS.find((p) => p.id === character.presetId) : undefined;
  return { voiceId: preset?.voiceId ?? "narrator", speed: 1, emotion: "upbeat" };
}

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
  const project = await store.getProject(projectId);
  if (!project || project.userId !== userId) return fail(404, "Project not found. Write the script first.");

  // Earlier assets can be kept only from this user's own finished run of this project.
  const previous: Record<string, SceneAsset> = {};
  if (fromRunId) {
    const prev = await store.getRun(fromRunId);
    if (prev && prev.userId === userId && prev.projectId === projectId && prev.kind === "assets" && prev.status === "done") {
      for (const a of (prev.output as AssetsRunOutput).scenes) previous[a.sceneId] = a;
    }
  }

  const voice = voiceFor(character);
  const redo = new Set(redoImages);
  const plan = scenes.map((s) => {
    const old = previous[s.sceneId];
    const voiceChanged = !old || old.voiceKey !== voiceKey(s.dialogue, voice.voiceId);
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
  if (!voices && !images) return json({ runId: fromRunId, charged: 0, unchanged: true }, 200);

  const reuse: Record<string, SceneAsset> = {};
  for (const s of plan) if (previous[s.sceneId]) reuse[s.sceneId] = previous[s.sceneId];
  const input: AssetsRunInput = { character, voice, scenes: plan, reuse };
  const run = await store.createRun({ id: crypto.randomUUID(), userId, projectId, kind: "assets", input, stage: "queued" });
  const cost = assetsCost(voices, images);
  const what = [voices && `${voices} voice${voices > 1 ? "s" : ""}`, images && `${images} image${images > 1 ? "s" : ""}`].filter(Boolean).join(", ");
  const charge = await chargeRun(userId, run.id, cost, `Assets: ${what}`);
  if (!charge.ok) {
    await store.updateRun(run.id, { status: "failed", error: "Not enough credits" });
    return json({ error: `This needs ${cost} credits and you have ${charge.balance}.`, code: "insufficient_credits", needed: cost, balance: charge.balance }, 402);
  }
  try {
    await inngest.send({ name: EVENTS.assetsRequested, data: { runId: run.id, userId } });
  } catch (error) {
    await refundRun(run.id, "job runner unavailable");
    await store.updateRun(run.id, { status: "failed", error: "Job runner unavailable" });
    return inngestUnavailable(error);
  }
  return json({ runId: run.id, charged: cost, balance: charge.balance, voices, images }, 202);
}
