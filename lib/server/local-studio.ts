import "server-only";
import { scriptResult, assemble, preview } from "./teaching-studio-shared";
export { toScript } from "./teaching-studio-shared";
import { beginTrace } from "./traces";
import { setTimeout as delay } from "node:timers/promises";
import type { Brief } from "@/lib/canvas/types";
import { LOCAL_CAPTIONS } from "@/lib/canvas/presets";
import type {
  ScriptRunInput,
  AssetsRunInput,
  VideoRunInput,
} from "@/lib/inngest/functions";
import { writeLesson, LessonError } from "@/lib/lessons/author";
import { enqueue, getJob, work, artifactDirectory } from "@/lib/lessons/jobs";
import { renderLesson, probeLesson } from "@/lib/lessons/render";
import { store, type RunKind } from "./store";
import path from "node:path";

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
  const update = async (stage: string, progress: number) => {
    await store.updateRun(id, { status: "running", stage, progress });
  };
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
