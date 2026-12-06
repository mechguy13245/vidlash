import { z } from "zod";
import { inngest, EVENTS } from "@/lib/inngest/client";
import type { VideoRunInput } from "@/lib/inngest/functions";
import { StoryboardScene } from "@/lib/ai/schemas";
import { PRESETS } from "@/lib/canvas/presets";
import type { Character, Voice } from "@/lib/canvas/types";
import { getOwnerId } from "@/lib/server/auth";
import { fail, inngestUnavailable, json, parseBody } from "@/lib/server/http";
import { CharacterInput, ProjectId } from "@/lib/server/inputs";
import { store } from "@/lib/server/store";
import { chargeRun, refundRun } from "@/lib/server/credits";
import { videoCost } from "@/lib/billing/pricing";

const Body = z.object({
  projectId: ProjectId,
  character: CharacterInput,
  captionStyle: z.enum(["pop", "minimal", "hormozi"]).default("pop"),
  scenes: z
    .array(
      z.object({
        sceneId: z.string().min(1).max(64),
        dialogue: z.string().trim().min(1, "Every scene needs dialogue").max(1200),
        visual: z.string().max(1000).default(""),
        onScreenText: z.string().max(80).default(""),
        emphasis: z.array(z.string().max(40)).max(4).default([]),
        storyboard: StoryboardScene.nullable().default(null),
      }),
    )
    .min(2)
    .max(8),
});

/** Each character has a fixed voice; the user never picks or hears one before the video. */
function voiceFor(character: Character): Voice {
  const preset = character.kind === "preset" ? PRESETS.find((p) => p.id === character.presetId) : undefined;
  return { voiceId: preset?.voiceId ?? "narrator", speed: 1, emotion: "upbeat" };
}

/**
 * "Make my video": the approved script and chosen character go straight to a
 * final MP4. Poll GET /api/runs/:runId; the output carries videoUrl.
 */
export async function POST(request: Request) {
  const userId = await getOwnerId();
  if (!userId) return fail(401, "Sign in to make videos.");
  const body = await parseBody(request, Body);
  if (body.error) return body.error;
  const { projectId, character, captionStyle, scenes } = body.data;
  if (character.kind === "custom" && !character.consent) return fail(400, "Confirm you have the rights to the character image.");
  const project = await store.getProject(projectId);
  if (!project || project.userId !== userId) return fail(404, "Project not found. Write the script first.");

  const input: VideoRunInput = { character, voice: voiceFor(character), captionStyle, scenes };
  const run = await store.createRun({ id: crypto.randomUUID(), userId, projectId, kind: "video", input, stage: "queued" });
  const cost = videoCost(scenes.length);
  const charge = await chargeRun(userId, run.id, cost, `Video: ${scenes.length} scenes`);
  if (!charge.ok) {
    await store.updateRun(run.id, { status: "failed", error: "Not enough credits" });
    return json({ error: `This needs ${cost} credits and you have ${charge.balance}.`, code: "insufficient_credits", needed: cost, balance: charge.balance }, 402);
  }
  try {
    await inngest.send({ name: EVENTS.videoRequested, data: { runId: run.id, userId } });
  } catch (error) {
    await refundRun(run.id, "job runner unavailable");
    await store.updateRun(run.id, { status: "failed", error: "Job runner unavailable" });
    return inngestUnavailable(error);
  }
  return json({ runId: run.id, charged: cost, balance: charge.balance }, 202);
}
