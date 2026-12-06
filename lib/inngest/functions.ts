import { refundRun } from "@/lib/server/credits";
import "server-only";
import { NonRetriableError, type GetStepTools } from "inngest";
import { inngest, EVENTS } from "./client";
import { store } from "@/lib/server/store";
import { characterBible } from "@/lib/ai/playbook";
import { SCHEMA_VERSION, type FactSheet, type HookCandidate, type ScriptDraft, type StoryboardScene } from "@/lib/ai/schemas";
import { groundTopic } from "@/lib/ai/agents/grounding";
import { generateAngles, generateHooks, rankHooks, type RankedHook } from "@/lib/ai/agents/hooks";
import { lintCritiqueRewrite, verifyClaims, writeScript } from "@/lib/ai/agents/writer";
import { buildStoryboard, renderPrompt } from "@/lib/ai/agents/storyboard";
import type { PipelineInput } from "@/lib/ai/agents/context";
import type { Brief, CaptionStyle, Character, Voice } from "@/lib/canvas/types";
import { renderVideo } from "@/lib/media/render";
import { synthesize } from "@/lib/media/tts";
import { uploadToCloudinary } from "@/lib/media/storage";
import { falResult, falStatus, falSubmit, hasFal, imageInput, imageUrlOf, type FalJob } from "@/lib/media/fal";
import { SCENE_IMAGES } from "@/lib/canvas/presets";
import { hash } from "@/lib/canvas/hash";

type Step = GetStepTools<typeof inngest>;

export type ScriptRunInput = {
  brief: Brief;
  character: Character;
  voice: Voice;
  /** "auto" takes the judge's top hook; "user" pauses until /api/runs/:id/hook is called. */
  hookChoice: "auto" | "user";
};

export type VideoRunInput = {
  character: Character;
  voice: Voice;
  captionStyle: CaptionStyle;
  scenes: {
    sceneId: string;
    dialogue: string;
    visual: string;
    onScreenText: string;
    emphasis: string[];
    storyboard: StoryboardScene | null;
  }[];
};

/** What the canvas receives when a script run finishes. */
export type ScriptRunOutput = {
  schemaVersion: string;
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
  return run;
}

/** Refund first, so a client that sees "failed" already sees its credits back. */
async function failRun(runId: string, message: string) {
  await refundRun(runId);
  await store.updateRun(runId, { status: "failed", error: message.slice(0, 500) });
}

const setStage = (runId: string, stage: string, progress: number) =>
  store.updateRun(runId, { status: "running", stage, progress });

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

    const output = await step.run("storyboard", async () => {
      await setStage(runId, "storyboarding", 90);
      const board = await buildStoryboard(p, verified.script, ctx);
      const result: ScriptRunOutput = {
        schemaVersion: SCHEMA_VERSION,
        title: verified.script.title,
        scenes: verified.script.scenes.map((s, i) => ({
          ...s,
          storyboard: board.scenes[i],
          renderPrompt: renderPrompt(board.scenes[i], p.character),
        })),
        hook,
        hooks: ranked,
        lintIssues: checked.issues,
        factCheck: { verdicts: verified.verdicts.length, fixedScenes: verified.fixed },
        facts: { claims: facts.claims.length, sources: [...new Set(facts.claims.map((c) => c.source_url))] },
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
 * Approved script + character → final MP4. Runs only after the user presses
 * "Make my video". No lip-sync (docs/build-plan.md §10): characters are images
 * with light motion. Voice and images for all scenes run in parallel, then
 * FFmpeg renders and the MP4 is stored on Cloudinary.
 */
export const videoGeneration = inngest.createFunction(
  {
    id: "video-generation",
    name: "Final video: voice + visuals → MP4",
    triggers: [{ event: EVENTS.videoRequested }],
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
    const input = run.input as VideoRunInput;
    const bible = characterBible(input.character as never);
    const folder = `vidlash/projects/${run.projectId}`;
    const tag = runId.slice(0, 8);

    await step.run("voice-stage", () => setStage(runId, "recording the voice", 10));
    const voices = await Promise.all(
      input.scenes.map((scene) =>
        step.run(`voice-${scene.sceneId}`, async () => {
          const speech = await synthesize(scene.dialogue, {
            voiceId: input.voice.voiceId,
            speed: input.voice.speed,
            voiceTag: scene.storyboard?.voice_tag || undefined,
          });
          const audioUrl = speech.audioDataUri
            ? await uploadToCloudinary(speech.audioDataUri, { folder, publicId: `${tag}-${scene.sceneId}-voice`, resourceType: "video" })
            : null;
          return { audioUrl, words: speech.words, seconds: speech.seconds };
        }),
      ),
    );

    await step.run("visuals-stage", () => setStage(runId, "painting the scenes", 35));
    const refs = input.character.kind === "custom" && input.character.image ? [input.character.image] : [];
    const images = await Promise.all(
      input.scenes.map(async (scene, i) => {
        const prompt = scene.storyboard ? renderPrompt(scene.storyboard, bible) : `${scene.visual}. vertical 9:16, bold flat colours, no text`;
        if (!hasFal()) return SCENE_IMAGES[hash(`${scene.visual}${scene.sceneId}${i}`) % SCENE_IMAGES.length];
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

    const video = await step.run("render", async () => {
      await setStage(runId, "editing your video", 75);
      const { mp4, seconds } = await renderVideo(
        input.scenes.map((scene, i) => ({
          image: images[i],
          audio: voices[i].audioUrl,
          words: voices[i].words,
          seconds: voices[i].seconds,
          pauseAfterMs: scene.storyboard?.pause_after_ms ?? 150,
          emphasis: scene.emphasis,
          title: i === 0 ? scene.onScreenText || undefined : undefined,
          showCharacter: scene.storyboard?.show_character ?? (i === 0 || i === input.scenes.length - 1),
        })),
        input.captionStyle,
      );
      await setStage(runId, "uploading", 92);
      const url = await uploadToCloudinary(new Blob([new Uint8Array(mp4)], { type: "video/mp4" }), {
        folder,
        publicId: `${tag}-final`,
        resourceType: "video",
      });
      return { url, seconds };
    });

    await step.run("done", () =>
      store.updateRun(runId, {
        status: "done",
        stage: "done",
        progress: 100,
        output: { videoUrl: video.url, seconds: video.seconds, posterUrl: posterOf(video.url) },
      }),
    );
    return { videoUrl: video.url };
  },
);

/** Cloudinary serves a JPG frame of any uploaded video at the same path. */
function posterOf(url: string) {
  return url.includes("res.cloudinary.com") ? url.replace("/video/upload/", "/video/upload/so_1/").replace(/\.mp4$/, ".jpg") : null;
}

export const functions = [scriptPipeline, videoGeneration];
