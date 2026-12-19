import { z } from "zod";
import { prepareRun } from "@/lib/server/run-submission";
import type { AssetsRunInput, AssetsRunOutput, VideoRunInput } from "@/lib/inngest/functions";
import { getOwnerId } from "@/lib/server/auth";
import { fail, json, parseBody } from "@/lib/server/http";
import { CharacterInput, ProjectId } from "@/lib/server/inputs";
import { StoryboardScene } from "@/lib/ai/schemas";
import { store } from "@/lib/server/store";
import { RENDER_COST } from "@/lib/billing/pricing";
import { characterKey, imageKey, voiceFor, voiceKey } from "@/lib/canvas/assets";

const Body = z.object({
  projectId: ProjectId,
  character: CharacterInput,
  scriptRunId: z.string().uuid().optional(),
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
  const { projectId, assetsRunId, captionStyle, scenes, character } = body.data;
  if (character.kind === "custom" && !character.consent) return fail(400, "Confirm you have the rights to the character image.");
  if (new Set(scenes.map((s) => s.sceneId)).size !== scenes.length) return fail(400, "Scene ids must be unique.");
  const submission = await prepareRun(request, userId, "video", body.data);
  if (submission instanceof Response) return submission;
  const assetsRun = await store.getRun(assetsRunId);
  if (!assetsRun || assetsRun.userId !== userId || assetsRun.projectId !== projectId || assetsRun.kind !== "assets") {
    return fail(404, "Assets not found. Generate assets first.");
  }
  if (assetsRun.status !== "done") return fail(409, "The assets are still being made.");

  const made = (assetsRun.output as AssetsRunOutput).scenes;
  const source = assetsRun.input as AssetsRunInput & { scriptRunId?: string };
  const [script, latest] = await Promise.all([store.latestRun(projectId, "script"), store.latestRun(projectId, "assets")]);
  const voice = voiceFor(character);
  const outdated =
    script?.status !== "done" || script.id !== source.scriptRunId ||
    (body.data.scriptRunId && body.data.scriptRunId !== script.id) ||
    latest?.id !== assetsRunId || characterKey(source.character) !== characterKey(character) ||
    made.length !== scenes.length ||
    scenes.some((s, i) => {
      const a = made[i];
      return a.sceneId !== s.sceneId || a.voiceKey !== voiceKey(s.dialogue, voice, s.storyboard?.voice_tag) || a.imageKey !== imageKey(s.visual, s.storyboard, character);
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
        pauseAfterMs: scenes[i].storyboard?.pause_after_ms ?? a.pauseAfterMs,
        showCharacter: a.showCharacter,
        emphasis: scenes[i].emphasis,
        title: i === 0 ? scenes[i].onScreenText || undefined : undefined,
      })),
    },
  };
  return submission.submit({ input, cost: RENDER_COST, reason: `Render: ${scenes.length} scenes` });
}
