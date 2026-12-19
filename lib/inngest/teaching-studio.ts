import "server-only";
import { NonRetriableError } from "inngest";
import { EVENTS, inngest } from "./client";
import { wakeLessonQueue } from "@/lib/lessons/dispatch";
import { LessonError } from "@/lib/lessons/author";
import {
  enqueueTeachingVideo, failTeachingRun, loadTeachingStudioRun,
  makeTeachingAssets, syncTeachingVideo, writeTeachingScript,
} from "@/lib/server/teaching-studio";
import type { RunKind } from "@/lib/server/store";

type TeachingEvent = { runId: string; userId: string; kind: RunKind };
function eventData(value: unknown): TeachingEvent | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Partial<TeachingEvent>;
  return typeof data.runId === "string" && typeof data.userId === "string" &&
    ["script", "assets", "video"].includes(data.kind ?? "") ? data as TeachingEvent : null;
}

async function safeStep<T>(run: () => Promise<T>) {
  try { return await run(); }
  catch (error) {
    if (error instanceof LessonError) throw new NonRetriableError(error.message);
    throw error;
  }
}

export const teachingStudioGeneration = inngest.createFunction(
  {
    id: "teaching-studio",
    name: "Teaching Studio: script, illustrations and durable video",
    triggers: [{ event: EVENTS.teachingStudioRequested }],
    retries: 2,
    concurrency: [
      { key: "event.data.userId", limit: 2 },
      { key: "event.data.runId", limit: 1 },
    ],
    onFailure: async ({ event, error }) => {
      const data = eventData(event.data.event.data);
      if (data) await failTeachingRun(data.runId, data.userId, data.kind, error.message);
    },
  },
  async ({ event, step }) => {
    const data = eventData(event.data);
    if (!data) throw new NonRetriableError("Invalid Studio event.");
    const { runId, userId, kind } = data;
    const accepted = await step.run("load", () => safeStep(async () => !!await loadTeachingStudioRun(runId, userId, kind)));
    if (!accepted) return { skipped: true };
    if (kind === "script") {
      await step.run("write", () => safeStep(() => writeTeachingScript(runId, userId)));
      return { finished: true };
    }
    if (kind === "assets") {
      await step.run("illustrate", () => safeStep(() => makeTeachingAssets(runId, userId)));
      return { finished: true };
    }
    await step.run("enqueue", () => safeStep(() => enqueueTeachingVideo(runId, userId)));
    await step.run("wake", () => wakeLessonQueue(runId));
    // Each durable sleep releases the Vercel function. A reload or deployment
    // resumes from the saved step instead of enqueuing or charging another job.
    for (let poll = 0; poll < 100; poll++) {
      const status = await step.run(`progress-${poll}`, () => safeStep(() => syncTeachingVideo(runId, userId)));
      if (status.finished) return status;
      await step.sleep(`wait-${poll}`, "15s");
    }
    throw new NonRetriableError("Video creation stopped. Try again.");
  },
);
