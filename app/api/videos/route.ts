import { z } from "zod";
import { inngest, EVENTS } from "@/lib/inngest/client";
import type { AssetsRunInput, AssetsRunOutput, VideoRunInput } from "@/lib/inngest/functions";
import { getOwnerId } from "@/lib/server/auth";
import { fail, inngestUnavailable, json, parseBody } from "@/lib/server/http";
import { ProjectId } from "@/lib/server/inputs";
import { StoryboardScene } from "@/lib/ai/schemas";
import { store } from "@/lib/server/store";
import { chargeRun, refundRun } from "@/lib/server/credits";
import { RENDER_COST } from "@/lib/billing/pricing";
import { imageKey, voiceKey } from "@/lib/canvas/assets";

const Body = z.object({
  projectId: ProjectId,
  assetsRunId: z.string().uuid(),
  captionStyle: z.enum(["pop", "minimal", "hormozi"]).default("pop"),
  /** The script as it is now, in order. It must match the assets. */
  scenes: z
    .array(
      z.object({
        sceneId: z.string().min(1).max(64),
        dialogue: z.string().trim().min(1).max(1200),
        visual: z.string().max(1000).default(""),
        storyboard: StoryboardScene.nullable().default(null),
        onScreenText: z.string().max(80).default(""),
        emphasis: z.array(z.string().max(40)).max(4).default([]),
      }),
    )
    .min(2)
    .max(8),
});

/**
 * "Make my video": renders the ready assets into the final MP4. Refuses if the
 * script changed since the assets were made. Poll GET /api/runs/:runId; the
 * output carries videoUrl.
 */
export async function POST(request: Request) {
  const userId = await getOwnerId();
  if (!userId) return fail(401, "Sign in to make videos.");
  const body = await parseBody(request, Body);
  if (body.error) return body.error;
  const { projectId, assetsRunId, captionStyle, scenes } = body.data;
  const assetsRun = await store.getRun(assetsRunId);
  if (!assetsRun || assetsRun.userId !== userId || assetsRun.projectId !== projectId || assetsRun.kind !== "assets") {
    return fail(404, "Assets not found. Generate assets first.");
  }
  if (assetsRun.status !== "done") return fail(409, "The assets are still being made.");

  const made = (assetsRun.output as AssetsRunOutput).scenes;
  const { character, voice } = assetsRun.input as AssetsRunInput;
  const outdated =
    made.length !== scenes.length ||
    scenes.some((s, i) => {
      const a = made[i];
      return a.sceneId !== s.sceneId || a.voiceKey !== voiceKey(s.dialogue, voice.voiceId) || a.imageKey !== imageKey(s.visual, s.storyboard, character);
    });
  if (outdated) return json({ error: "The script changed since the assets were made. Update the assets first.", code: "assets_outdated" }, 409);

  const input: VideoRunInput = {
    assetsRunId,
    props: {
      captionStyle,
      scenes: made.map((a, i) => ({
        image: a.image,
        audio: a.audioUrl,
        words: a.words,
        seconds: a.seconds,
        pauseAfterMs: a.pauseAfterMs,
        showCharacter: a.showCharacter,
        emphasis: scenes[i].emphasis,
        title: i === 0 ? scenes[i].onScreenText || undefined : undefined,
      })),
    },
  };
  const run = await store.createRun({ id: crypto.randomUUID(), userId, projectId, kind: "video", input, stage: "queued" });
  const charge = await chargeRun(userId, run.id, RENDER_COST, `Render: ${scenes.length} scenes`);
  if (!charge.ok) {
    await store.updateRun(run.id, { status: "failed", error: "Not enough credits" });
    return json({ error: `This needs ${RENDER_COST} credits and you have ${charge.balance}.`, code: "insufficient_credits", needed: RENDER_COST, balance: charge.balance }, 402);
  }
  try {
    await inngest.send({ name: EVENTS.videoRequested, data: { runId: run.id, userId } });
  } catch (error) {
    await refundRun(run.id, "job runner unavailable");
    await store.updateRun(run.id, { status: "failed", error: "Job runner unavailable" });
    return inngestUnavailable(error);
  }
  return json({ runId: run.id, charged: RENDER_COST, balance: charge.balance }, 202);
}
