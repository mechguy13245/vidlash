import "server-only";
import { beginTrace } from "./traces";
import { setTimeout as delay } from "node:timers/promises";
import sharp from "sharp";
import { SCHEMA_VERSION, type ScriptDraft, type ScriptScene, type HookCandidate } from "@/lib/ai/schemas";
import { mockStoryboard } from "@/lib/ai/agents/mock";
import { imageKey, voiceKey, type SceneAsset } from "@/lib/canvas/assets";
import type { Brief } from "@/lib/canvas/types";
import { LOCAL_CAPTIONS } from "@/lib/canvas/presets";
import type {
  ScriptRunInput,
  ScriptRunOutput,
  AssetsRunInput,
  AssetsRunOutput,
  VideoRunInput,
} from "@/lib/inngest/functions";
import { sceneArt } from "@/lib/lessons/art";
import { writeLesson, LessonError } from "@/lib/lessons/author";
import { enqueue, getJob, work, artifactDirectory } from "@/lib/lessons/jobs";
import { renderLesson, probeLesson } from "@/lib/lessons/render";
import type { Lesson } from "@/lib/lessons/types";
import { estimateWords } from "@/lib/media/tts";
import { store, type RunKind } from "./store";
import path from "node:path";

export function toScript(lesson: Lesson): ScriptDraft {
  const scenes = lesson.scenes.map(({ heading, narration }, i): ScriptScene => {
    const last = i === lesson.scenes.length - 1;
    return {
      scene_id: "s" + (i + 1),
      kind: i === 0 ? "hook_talking" : last ? "outro_talking" : "body_voiceover",
      beat: i === 0 ? "hook" : last ? "outro" : i === 1 ? "setup" : i === 2 ? "mechanism" : "example",
      dialogue: narration,
      exit_hook: "",
      claim_ids: [],
      caption_emphasis: [narration.match(/[a-zA-Z]{5,}/)?.[0] || narration.split(" ")[0]].map((word) =>
        word.slice(0, 40),
      ),
      on_screen_text: heading,
      visual_idea: heading,
    };
  });
  return { title: lesson.title, scenes, loop_line: "" };
}

function scriptResult(lesson: Lesson) {
  const script = toScript(lesson);
  const storyboard = mockStoryboard(script);
  for (const [i, row] of storyboard.scenes.entries()) {
    row.setting = lesson.scenes[i].visual;
    row.show_character = false;
    row.shot_type = "diagram";
    row.action = "Reveal the diagram in steps";
  }
  const hook: HookCandidate = {
    hook_id: "h1",
    formula: "curiosity_question",
    spoken: script.scenes[0].dialogue,
    on_screen_text: script.scenes[0].on_screen_text,
    first_frame: script.scenes[0].visual_idea,
    payoff_claim_ids: [],
    est_probability: 1,
  };
  const output: ScriptRunOutput = {
    schemaVersion: SCHEMA_VERSION,
    demo: lesson.mode === "sample",
    title: script.title,
    scenes: script.scenes.map((s, i) => ({
      ...s,
      storyboard: storyboard.scenes[i],
      renderPrompt: s.visual_idea,
    })),
    hook,
    hooks: [],
    lintIssues: [],
    factCheck: { verdicts: 0, fixedScenes: [] },
    facts: { claims: 0, sources: lesson.sources },
  };
  return { script, storyboard, output };
}

function assemble(input: AssetsRunInput, title: string): Lesson {
  return {
    title,
    mode: "notes",
    sources: [],
    scenes: input.scenes.map((s) => ({
      heading: (s.visual || s.dialogue).slice(0, 60),
      narration: s.dialogue,
      visual: s.storyboard?.setting ?? "",
    })),
  };
}

async function preview(input: AssetsRunInput, title: string): Promise<AssetsRunOutput> {
  const lesson = assemble(input, title);
  const scenes: SceneAsset[] = [];
  for (const [i, s] of input.scenes.entries()) {
    const old = input.reuse[s.sceneId];
    const words = !s.makeVoice && old ? old.words : estimateWords(s.dialogue, input.voice.speed);
    const image =
      !s.makeImage && old
        ? old.image
        : "data:image/jpeg;base64," +
          (
            await sharp(await sceneArt(lesson, i))
              .resize(450)
              .jpeg({ quality: 85 })
              .toBuffer()
          ).toString("base64");
    scenes.push({
      sceneId: s.sceneId,
      image,
      audioUrl: null,
      words,
      seconds: (words.at(-1)?.end ?? 0) + 0.3,
      pauseAfterMs: s.storyboard?.pause_after_ms ?? 150,
      showCharacter: false,
      voiceKey:
        !s.makeVoice && old ? old.voiceKey : voiceKey(s.dialogue, input.voice, s.storyboard?.voice_tag),
      imageKey: !s.makeImage && old ? old.imageKey : imageKey(s.visual, s.storyboard, input.character),
    });
  }
  return { scenes };
}

// The advanced editor uses the same private video library and queue as the
// main composer. Offline credits live only in the in-memory studio ledger.
export async function runLocalStudio(id: string, owner: string, kind: RunKind) {
  const trace = await beginTrace(kind === "script" ? "studio.script" : kind === "assets" ? "studio.assets" : "studio.video");
  try {
    const result = await processStudioRun(id, owner, kind);
    trace?.finish("completed");
    return result;
  } catch (error) {
    trace?.finish("failed");
    throw error;
  }
}

async function processStudioRun(id: string, owner: string, kind: RunKind) {
  const run = await store.getRun(id);
  if (!run || run.userId !== owner || run.kind !== kind || run.status !== "queued") return;
  const project = await store.getProject(run.projectId);
  if (!project || project.userId !== owner) throw new LessonError("Project not found.");
  const update = (stage: string, progress: number) =>
    store.updateRun(id, { status: "running", stage, progress });
  const finish = (output: unknown) =>
    store.updateRun(id, { status: "done", stage: "done", progress: 100, output });
  if (kind === "script") {
    const { brief } = run.input as ScriptRunInput;
    await update("Writing your lesson", 10);
    const lesson = await writeLesson({ id, prompt: brief.topic, duration: brief.duration });
    const { script, storyboard, output } = scriptResult(lesson);
    await store.updateProject(project.id, { title: lesson.title, script, storyboard });
    return finish(output);
  }
  if (kind === "assets") {
    await update("Preparing diagrams and voice timing", 20);
    return finish(await preview(run.input as AssetsRunInput, project.title));
  }
  const { assetsRunId, props } = run.input as VideoRunInput;
  const assets = await store.getRun(assetsRunId);
  if (
    !assets ||
    assets.userId !== owner ||
    assets.projectId !== project.id ||
    assets.kind !== "assets" ||
    assets.status !== "done"
  )
    throw new LessonError("Update the assets first.");
  const lesson = assemble(assets.input as AssetsRunInput, project.title);
  const { duration, topic } = project.brief as Brief;
  await update("Queued for rendering", 2);
  enqueue(owner, { id, prompt: topic, duration, captionStyle: LOCAL_CAPTIONS[props.captionStyle] }, lesson);
  for (;;) {
    const job = getJob(owner, id);
    if (job.status === "failed") throw new LessonError(job.error || "The render failed.");
    if (job.status === "done") {
      const { seconds } = await probeLesson(path.join(artifactDirectory(owner, id), "video.mp4"));
      const base = "/api/lessons/" + id;
      return finish({ videoUrl: base + "/video.mp4", posterUrl: base + "/poster.jpg", seconds });
    }
    await update(job.stage, job.progress);
    if (
      !(await work(renderLesson, (job) => {
        if (job.id === id) return update(job.stage, job.progress);
      }))
    )
      await delay(700);
  }
}
