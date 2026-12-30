import { refundRun } from "@/lib/server/credits";
import "server-only";
import { NonRetriableError, type GetStepTools } from "inngest";
import { inngest, EVENTS } from "./client";
import { store } from "@/lib/server/store";
import { characterBible } from "@/lib/ai/playbook";
import { sceneBudgets } from "@/lib/ai/playbook";
import { lintScript } from "@/lib/ai/lint";
import { isMockAI } from "@/lib/ai/claude";
import { SCHEMA_VERSION, type FactSheet, type HookCandidate, type ScriptDraft, type StoryboardScene } from "@/lib/ai/schemas";
import { groundTopic } from "@/lib/ai/agents/grounding";
import { generateAngles, generateHooks, rankHooks, type RankedHook } from "@/lib/ai/agents/hooks";
import { lintCritiqueRewrite, verifyClaims, writeScript } from "@/lib/ai/agents/writer";
import { buildStoryboard, renderPrompt } from "@/lib/ai/agents/storyboard";
import type { PipelineInput } from "@/lib/ai/agents/context";
import type { Brief, Character, Voice } from "@/lib/canvas/types";
import { cleanupSandboxRender, readPrivateBlob, renderLocally, sandboxAvailable, sandboxRenderProgress, startSandboxRender } from "@/lib/media/render";
import { FPS, totalFrames, type ExplainerProps } from "@/remotion/types";
import { synthesize } from "@/lib/media/tts";
import { storeVideoMaster, uploadToCloudinary } from "@/lib/media/storage";
import { falResult, falStatus, falSubmit, hasFal, imageInput, imageUrlOf, type FalJob } from "@/lib/media/fal";
import { SCENE_IMAGES } from "@/lib/canvas/presets";
import { hash } from "@/lib/canvas/hash";
import { imageKey, voiceKey, type SceneAsset } from "@/lib/canvas/assets";
import { lessonGeneration, lessonMaintenance } from "./lessons";
import { teachingStudioGeneration } from "./teaching-studio";

type Step = GetStepTools<typeof inngest>;

export type ScriptRunInput = {
  brief: Brief;
  character: Character;
  voice: Voice;
  /** "auto" takes the judge's top hook; "user" pauses until /api/runs/:id/hook is called. */
  hookChoice: "auto" | "user";
};

/** One scene as sent to the Assets step. */
export type AssetSceneInput = {
  sceneId: string;
  dialogue: string;
  visual: string;
  storyboard: StoryboardScene | null;
  /** Make a new voice / image for this scene (otherwise reuse[sceneId] is used). */
  makeVoice: boolean;
  makeImage: boolean;
};

export type AssetsRunInput = {
  character: Character;
  voice: Voice;
  scenes: AssetSceneInput[];
  /** Earlier assets to keep, by scene id (checked by the API: same user and project). */
  reuse: Record<string, SceneAsset>;
};

export type AssetsRunOutput = { scenes: SceneAsset[] };

/** The render reads ready assets only. */
export type VideoRunInput = { assetsRunId: string; props: ExplainerProps };

/** What the canvas receives when a script run finishes. */
export type ScriptRunOutput = {
  schemaVersion: string;
  /** True when the output uses synthetic fixtures rather than live research and generation. */
  demo: boolean;
  title: string;
  scenes: (ScriptDraft["scenes"][number] & { storyboard: StoryboardScene; renderPrompt: string })[];
  hook: HookCandidate;
  hooks: RankedHook[];
  lintIssues: { scene_id: string; rule: string; message: string }[];
  factCheck: { verdicts: number; fixedScenes: string[] };
  facts: { claims: number; sources: string[] };
};

async function loadRun(runId: string) {
  const run = await store.getRun(runId);
  if (!run) throw new NonRetriableError(`Run ${runId} not found`);
  if (run.status === "done" || run.status === "failed") throw new NonRetriableError("Run already finished.");
  return run;
}

/** Refund first, so a client that sees "failed" already sees its credits back. */
async function failRun(runId: string, message: string) {
  const run = await store.getRun(runId);
  if (!run || run.status === "done" || run.status === "failed") return;
  await refundRun(runId);
  await store.updateRun(runId, { status: "failed", error: message.slice(0, 500) });
}

async function setStage(runId: string, stage: string, progress: number) {
  // Inngest may replay a cached load after the submission was failed and refunded.
  if (!await store.updateRun(runId, { status: "running", stage, progress }))
    throw new NonRetriableError("Run already finished.");
}

export const scriptPipeline = inngest.createFunction(
  {
    id: "script-pipeline",
    name: "Script pipeline: topic → hooks → script → storyboard",
    triggers: [{ event: EVENTS.scriptRequested }],
    retries: 2,
    concurrency: [{ key: "event.data.userId", limit: 2 }],
    onFailure: async ({ event, error }) => {
      const runId = (event.data.event.data as { runId?: string }).runId;
      if (runId) await failRun(runId, error.message);
    },
  },
  async ({ event, step }) => {
    const { runId } = event.data as { runId: string; userId: string };
    const run = await step.run("load", () => loadRun(runId));
    const input = run.input as ScriptRunInput;
    const ctx = { runId, userId: run.userId };
    const p: PipelineInput = {
      topic: input.brief.topic.trim(),
      duration: input.brief.duration,
      tone: input.brief.tone,
      character: characterBible(input.character as never),
    };
    if (!p.topic) throw new NonRetriableError("The brief has no topic.");

    const facts = await step.run("ground", async () => {
      await setStage(runId, "researching", 8);
      const f = await groundTopic(p, ctx);
      await store.updateProject(run.projectId, { factSheet: f });
      return f;
    });
    if (!facts.claims.length) throw new NonRetriableError("Research found no sourced facts for this topic.");

    const angles = await step.run("angles", async () => {
      await setStage(runId, "finding angles", 25);
      const a = await generateAngles(p, facts, ctx);
      await store.updateProject(run.projectId, { angles: a });
      return a;
    });
    const angle = angles.angles.find((a) => a.angle_id === angles.chosen_angle_id) ?? angles.angles[0];

    const ranked = await step.run("hooks", async () => {
      await setStage(runId, "writing hooks", 35);
      const hooks = await generateHooks(p, facts, angle, ctx);
      await setStage(runId, "judging hooks", 48);
      const r = await rankHooks(p, facts, hooks, ctx);
      await store.updateProject(run.projectId, { hooks: r });
      return r;
    });

    let hook: HookCandidate = ranked[0];
    if (input.hookChoice === "user") {
      await step.run("await-hook", () =>
        store.updateRun(runId, { status: "awaiting_input", stage: "pick a hook", progress: 55, output: { hooks: ranked } }),
      );
      const picked = await step.waitForEvent("hook-selected", {
        event: EVENTS.hookSelected,
        timeout: "24h",
        match: "data.runId",
      });
      const data = picked?.data as { hookId?: string; spoken?: string } | undefined;
      const chosen = ranked.find((h) => h.hook_id === data?.hookId) ?? ranked[0];
      hook = data?.spoken?.trim() ? { ...chosen, spoken: data.spoken.trim() } : chosen;
    }
    await step.run("save-hook", () => store.updateProject(run.projectId, { chosenHookId: hook.hook_id }));

    const draft = await step.run("write", async () => {
      await setStage(runId, "writing script", 60);
      return writeScript(p, facts as FactSheet, angle, hook, ctx);
    });

    const checked = await step.run("lint-critique", async () => {
      await setStage(runId, "checking script", 72);
      return lintCritiqueRewrite(p, facts, draft, ctx);
    });

    const verified = await step.run("verify", async () => {
      await setStage(runId, "fact-checking", 82);
      return verifyClaims(p, facts, checked.script, ctx);
    });

    const finalLintIssues = lintScript(verified.script, sceneBudgets(p.duration, p.tone), facts);

    const output = await step.run("storyboard", async () => {
      await setStage(runId, "storyboarding", 90);
      const board = await buildStoryboard(p, verified.script, ctx);
      const result: ScriptRunOutput = {
        schemaVersion: SCHEMA_VERSION,
        demo: isMockAI(),
        title: verified.script.title,
        scenes: verified.script.scenes.map((s, i) => ({
          ...s,
          storyboard: board.scenes[i],
          renderPrompt: renderPrompt(board.scenes[i], p.character),
        })),
        hook,
        hooks: ranked,
        lintIssues: finalLintIssues,
        factCheck: { verdicts: verified.verdicts.length, fixedScenes: verified.fixed },
        facts: { claims: facts.claims.length, sources: [...new Set(facts.claims.map((c) => c.source_url).filter(Boolean))] },
      };
      await store.updateProject(run.projectId, { script: verified.script, storyboard: board, title: verified.script.title });
      await store.updateRun(runId, { status: "done", stage: "done", progress: 100, output: result });
      return { scenes: result.scenes.length };
    });
    return output;
  },
);

/** Polls a fal job with durable sleeps (each check is its own memoized step). */
async function waitForFal(step: Step, name: string, job: FalJob) {
  for (let i = 0; i < 120; i++) {
    const status = await step.run(`${name}-status-${i}`, () => falStatus(job));
    if (status === "COMPLETED") return step.run(`${name}-result`, () => falResult<unknown>(job));
    if (status !== "IN_QUEUE" && status !== "IN_PROGRESS") throw new Error(`${name}: fal job ${status}`);
    await step.sleep(`${name}-wait-${i}`, i < 6 ? "3s" : "10s");
  }
  throw new Error(`${name}: fal job timed out`);
}

/**
 * Assets step: a voice and an image per scene, made after the user approves
 * the script and character ("Generate assets"). Scenes that did not change
 * keep their earlier assets, so a fix to one scene re-makes only that scene.
 * No lip-sync (docs/build-plan.md §10): characters are images with light motion.
 */
export const assetGeneration = inngest.createFunction(
  {
    id: "asset-generation",
    name: "Assets: voice + image per scene",
    triggers: [{ event: EVENTS.assetsRequested }],
    retries: 2,
    concurrency: [{ key: "event.data.userId", limit: 1 }],
    onFailure: async ({ event, error }) => {
      const runId = (event.data.event.data as { runId?: string }).runId;
      if (runId) await failRun(runId, error.message);
    },
  },
  async ({ event, step }) => {
    const { runId } = event.data as { runId: string };
    const run = await step.run("load", () => loadRun(runId));
    const input = run.input as AssetsRunInput;
    const bible = characterBible(input.character as never);
    const folder = `vidlash/projects/${run.projectId}`;
    const tag = runId.slice(0, 8);
    const voiceCount = input.scenes.filter((s) => s.makeVoice).length;

    await step.run("voice-stage", () => setStage(runId, voiceCount ? "recording the voice" : "reusing the voice", 10));
    const voices = await Promise.all(
      input.scenes.map((scene) => {
        const old = input.reuse[scene.sceneId];
        if (!scene.makeVoice && old) return { audioUrl: old.audioUrl, words: old.words, seconds: old.seconds };
        return step.run(`voice-${scene.sceneId}`, async () => {
          const speech = await synthesize(scene.dialogue, {
            voiceId: input.voice.voiceId,
            speed: input.voice.speed,
            voiceTag: scene.storyboard?.voice_tag || undefined,
          });
          const audioUrl = speech.audioDataUri
            ? await uploadToCloudinary(speech.audioDataUri, { folder, publicId: `${tag}-${scene.sceneId}-voice`, resourceType: "video" })
            : null;
          return { audioUrl, words: speech.words, seconds: speech.seconds };
        });
      }),
    );

    await step.run("visuals-stage", () => setStage(runId, "painting the scenes", 40));
    const refs = input.character.kind === "custom" && input.character.image ? [input.character.image] : [];
    const images = await Promise.all(
      input.scenes.map(async (scene, i) => {
        const old = input.reuse[scene.sceneId];
        if (!scene.makeImage && old) return old.image;
        const prompt = scene.storyboard ? renderPrompt(scene.storyboard, bible) : `${scene.visual}. vertical 9:16, bold flat colours, no text`;
        // Demo mode: a placeholder that changes on every remake.
        if (!hasFal()) {
          const pool = SCENE_IMAGES.filter((u) => u !== old?.image);
          return pool[hash(`${scene.visual}${scene.sceneId}${i}${runId}`) % pool.length];
        }
        const req = imageInput(prompt, scene.storyboard?.show_character ? refs : []);
        const job = await step.run(`image-submit-${scene.sceneId}`, () => falSubmit(req.model, req.input));
        const out = await waitForFal(step, `image-${scene.sceneId}`, job);
        const url = imageUrlOf(out);
        if (!url) throw new Error("The image model returned no image");
        return step.run(`image-store-${scene.sceneId}`, () =>
          uploadToCloudinary(url, { folder, publicId: `${tag}-${scene.sceneId}-image`, resourceType: "image" }),
        );
      }),
    );

    const output: AssetsRunOutput = {
      scenes: input.scenes.map((scene, i) => {
        const old = input.reuse[scene.sceneId];
        return {
          sceneId: scene.sceneId,
          image: images[i],
          audioUrl: voices[i].audioUrl,
          words: voices[i].words,
          seconds: voices[i].seconds,
          pauseAfterMs: scene.storyboard?.pause_after_ms ?? old?.pauseAfterMs ?? 150,
          showCharacter: scene.storyboard?.show_character ?? old?.showCharacter ?? (i === 0 || i === input.scenes.length - 1),
          // A reused asset keeps the key it was made with, so it still shows as changed if it is.
          voiceKey: scene.makeVoice || !old ? voiceKey(scene.dialogue, input.voice, scene.storyboard?.voice_tag) : old.voiceKey,
          imageKey: scene.makeImage || !old ? imageKey(scene.visual, scene.storyboard, input.character) : old.imageKey,
        };
      }),
    };
    await step.run("done", () => store.updateRun(runId, { status: "done", stage: "done", progress: 100, output }));
    return { scenes: output.scenes.length };
  },
);

/**
 * "Make my video": renders the ready assets with Remotion (Vercel Sandbox in
 * production, this machine locally) and stores the MP4 on Cloudinary.
 */
export const videoGeneration = inngest.createFunction(
  {
    id: "video-generation",
    name: "Final video: render assets → MP4",
    triggers: [{ event: EVENTS.videoRequested }],
    retries: 2,
    concurrency: [{ key: "event.data.userId", limit: 1 }],
    onFailure: async ({ event }) => {
      const runId = (event.data.event.data as { runId?: string }).runId;
      if (runId) await failRun(runId, "Could not finish the video. Please try again.");
    },
  },
  async ({ event, step }) => {
    const { runId } = event.data as { runId: string };
    const run = await step.run("load", () => loadRun(runId));
    const { props } = run.input as VideoRunInput;

    const seconds = Math.round((totalFrames(props.scenes) / FPS) * 10) / 10;

    if (sandboxAvailable()) {
      // Production: a detached render in a Vercel Sandbox, checked every 10 s.
      const handle = await step.run("render-start", async () => {
        await setStage(runId, "editing your video", 10);
        return startSandboxRender(props, `renders/${runId}.mp4`);
      });
      let blobUrl: string | null = null;
      for (let i = 0; i < 120 && !blobUrl; i++) {
        await step.sleep(`render-wait-${i}`, "10s");
        const p = await step.run(`render-check-${i}`, async () => {
          const res = await sandboxRenderProgress(handle);
          if (res.state === "running") await setStage(runId, "editing your video", 10 + Math.round(res.progress * 80));
          return res;
        });
        if (p.state === "error") {
          await step.run("render-cleanup-failed", () => cleanupSandboxRender(handle));
          throw new Error(`Render failed: ${p.message}`);
        }
        if (p.state === "done") blobUrl = p.url;
      }
      if (!blobUrl) {
        await step.run("render-cleanup-timeout", () => cleanupSandboxRender(handle));
        throw new Error("The render took longer than 20 minutes");
      }
      const finalBlob = blobUrl;
      await step.run("store-private-video", async () => {
        await setStage(runId, "uploading", 92);
        // The Blob store is private, so download the MP4 here and upload the bytes.
        await storeVideoMaster(await readPrivateBlob(finalBlob), runId);
        await cleanupSandboxRender(handle, finalBlob);
      });
    } else {
      // Local dev: render on this machine.
      await step.run("render-private-video", async () => {
        await setStage(runId, "editing your video", 10);
        const mp4 = await renderLocally(props);
        await setStage(runId, "uploading", 92);
        await storeVideoMaster(new Blob([new Uint8Array(mp4)], { type: "video/mp4" }), runId);
      });
    }
    await step.run("done", () =>
      store.updateRun(runId, {
        status: "done",
        stage: "done",
        progress: 100,
        output: { storage: "authenticated", seconds },
      }),
    );
    return { seconds };
  },
);

export const functions = [scriptPipeline, assetGeneration, videoGeneration, lessonGeneration, lessonMaintenance, teachingStudioGeneration];
