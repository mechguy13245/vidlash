import "server-only";
import type { AssetsRunInput, ScriptRunInput, ScriptRunOutput, VideoRunInput } from "@/lib/inngest/functions";
import { LOCAL_CAPTIONS } from "@/lib/canvas/presets";
import type { Brief } from "@/lib/canvas/types";
import { LessonError, writeLesson, type LessonRequest } from "@/lib/lessons/author";
import { lessonIssues, lessonMessage } from "@/lib/lessons/messages";
import type { Lesson, LessonJob } from "@/lib/lessons/types";
import { refundRun } from "./credits";
import { store, type RunKind } from "./store";
import { assemble, preview, scriptResult } from "./teaching-studio-shared";

export const teachingStudioEnabled = () => process.env.VIDLASH_OFFLINE !== "1" &&
  process.env.VIDLASH_STUDIO_ENGINE === "teaching";

// The queue is an I/O boundary shared by the worker and its acceptance tests.
// Only the server calls enqueuePrepared: the Studio run has already been billed.
export type TeachingLessonQueue = {
  enqueue(owner: string, request: LessonRequest, lesson: Lesson): Promise<LessonJob>;
  get(owner: string, id: string): Promise<LessonJob>;
  cancel(owner: string, id: string): Promise<void>;
};
const connectedQueue: TeachingLessonQueue = {
  enqueue: async (owner, request, lesson) => (await import("@/lib/lessons/jobs-postgres")).enqueuePrepared(owner, request, lesson),
  get: async (owner, id) => (await import("@/lib/lessons/jobs-postgres")).getJob(owner, id),
  cancel: async (owner, id) => { await (await import("@/lib/lessons/jobs-postgres")).deleteJob(owner, id, { cancel: true }); },
};

function engineOf(input: unknown) {
  return input && typeof input === "object" && "studioEngine" in input ? input.studioEngine : null;
}

/** Reject another owner's event before any project read, refund or mutation. */
export async function loadTeachingStudioRun(runId: string, owner: string, kind: RunKind) {
  const run = await store.getRun(runId);
  if (!run || run.userId !== owner || run.kind !== kind || engineOf(run.input) !== "teaching" ||
    run.status === "done" || run.status === "failed") return null;
  const project = await store.getProject(run.projectId);
  if (!project || project.userId !== owner) throw new LessonError("Project not found.", 404);
  return { run, project };
}

async function finish(runId: string, owner: string, kind: RunKind, output: unknown) {
  // A delayed/replayed step must not revive a failed or completed run.
  if (!await loadTeachingStudioRun(runId, owner, kind)) return;
  await store.updateRun(runId, { status: "done", stage: "done", progress: 100, output, error: null });
}

export async function writeTeachingScript(runId: string, owner: string) {
  const current = await loadTeachingStudioRun(runId, owner, "script");
  if (!current) return;
  const { run, project } = current;
  const { brief, character, hookChoice } = run.input as ScriptRunInput;
  if (character.kind === "custom" || hookChoice !== "auto")
    throw new LessonError("Teaching Studio uses illustrations and a single script.", 422);
  if ((await store.latestRun(project.id, "script"))?.id !== runId)
    throw new LessonError("A newer script has already been requested.", 409);
  if (!await store.updateRun(runId, { status: "running", stage: "Writing your lesson", progress: 10 })) return;
  const lesson = await writeLesson({ id: runId, prompt: brief.topic, duration: brief.duration });
  const { script, storyboard, output } = scriptResult(lesson);
  if ((await store.latestRun(project.id, "script"))?.id !== runId)
    throw new LessonError("A newer script has already been requested.", 409);
  if (!await loadTeachingStudioRun(runId, owner, "script")) return;
  await store.updateProject(project.id, { title: lesson.title, script, storyboard });
  await finish(runId, owner, "script", output);
}

export async function makeTeachingAssets(runId: string, owner: string) {
  const current = await loadTeachingStudioRun(runId, owner, "assets");
  if (!current) return;
  const { run, project } = current;
  const input = run.input as AssetsRunInput & { scriptRunId: string };
  const [script, latest] = await Promise.all([
    store.latestRun(project.id, "script"), store.latestRun(project.id, "assets"),
  ]);
  if (input.character.kind === "custom" || script?.status !== "done" || script.id !== input.scriptRunId || latest?.id !== runId)
    throw new LessonError("The script changed. Update the assets from the latest script.", 409);
  const source = await store.getRun(input.scriptRunId);
  if (!source || source.userId !== owner || source.projectId !== project.id || source.kind !== "script" ||
    engineOf(source.input) !== "teaching") throw new LessonError("Update the script first.", 409);
  if (!await store.updateRun(runId, { status: "running", stage: "Preparing diagrams and voice timing", progress: 20 })) return;
  const output = await preview(input, (source.output as ScriptRunOutput).title);
  if ((await store.latestRun(project.id, "script"))?.id !== input.scriptRunId)
    throw new LessonError("The script changed. Update the assets from the latest script.", 409);
  await finish(runId, owner, "assets", output);
}

export async function enqueueTeachingVideo(runId: string, owner: string, queue = connectedQueue) {
  const current = await loadTeachingStudioRun(runId, owner, "video");
  if (!current) return;
  const { run, project } = current;
  const { assetsRunId, props } = run.input as VideoRunInput;
  const assets = await store.getRun(assetsRunId);
  if (!assets || assets.userId !== owner || assets.projectId !== project.id ||
    assets.kind !== "assets" || assets.status !== "done" || engineOf(assets.input) !== "teaching")
    throw new LessonError("Update the assets first.", 409);
  const source = assets.input as AssetsRunInput & { scriptRunId: string };
  const script = await store.getRun(source.scriptRunId);
  if (!script || script.userId !== owner || script.projectId !== project.id ||
    script.kind !== "script" || script.status !== "done" || engineOf(script.input) !== "teaching")
    throw new LessonError("Update the assets first.", 409);
  if (source.character.kind === "custom" || !Object.hasOwn(LOCAL_CAPTIONS, props.captionStyle))
    throw new LessonError("Choose illustrations and a supported caption style.", 422);
  const { duration, topic } = (script.input as ScriptRunInput).brief as Brief;
  if (!await store.updateRun(runId, { status: "running", stage: "Queued for rendering", progress: 2 })) return;
  await queue.enqueue(owner, { id: runId, prompt: topic, duration, captionStyle: LOCAL_CAPTIONS[props.captionStyle] },
    assemble(source, (script.output as ScriptRunOutput).title));
}

export async function syncTeachingVideo(runId: string, owner: string, queue = connectedQueue) {
  const current = await loadTeachingStudioRun(runId, owner, "video");
  if (!current) return { finished: true };
  const job = await queue.get(owner, runId);
  if (job.status === "failed") throw new LessonError(lessonMessage(job.error, lessonIssues.render));
  if (job.status === "done") {
    if (!Number.isFinite(job.seconds) || !job.seconds || job.seconds <= 0)
      throw new LessonError(lessonIssues.render);
    const base = "/api/lessons/" + runId;
    await finish(runId, owner, "video", {
      videoUrl: base + "/video.mp4", posterUrl: base + "/poster.jpg", seconds: job.seconds,
    });
    return { finished: true };
  }
  await store.updateRun(runId, { status: "running", stage: job.stage, progress: job.progress });
  return { finished: false };
}

/** Refund before publishing failure, with the ledger enforcing one refund. */
export async function failTeachingRun(runId: string, owner: string, kind: RunKind, message?: string, queue = connectedQueue) {
  const run = await store.getRun(runId);
  if (!run || run.userId !== owner || run.kind !== kind || engineOf(run.input) !== "teaching" || run.status === "done") return;
  if (kind === "video") {
    try {
      const job = await queue.get(owner, runId);
      if (job.status === "done" && Number.isFinite(job.seconds) && Number(job.seconds) > 0) {
        await syncTeachingVideo(runId, owner, queue);
        return;
      }
      if (job.status === "queued" || job.status === "running") await queue.cancel(owner, runId);
    }
    catch (error) {
      if (error instanceof LessonError && error.status === 409) {
        // The renderer may have finished between our status read and cancel.
        const latest = await queue.get(owner, runId);
        if (latest.status === "done" && Number.isFinite(latest.seconds) && Number(latest.seconds) > 0) {
          await syncTeachingVideo(runId, owner, queue);
          return;
        }
        if (latest.status !== "done" && latest.status !== "failed") throw error;
      } else if (!(error instanceof LessonError && error.status === 404)) throw error;
    }
  }
  await refundRun(runId, "generation failed");
  await store.updateRun(runId, {
    status: "failed", stage: "Failed",
    error: lessonMessage(message, kind === "script" ? lessonIssues.writing : lessonIssues.render),
  });
}
