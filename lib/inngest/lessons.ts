import "server-only";
import { inngest, EVENTS } from "./client";
import { LessonError, writeLesson } from "../lessons/author";
import { lessonWriterAllowedFor, withHostedWriterCallLimit } from "../lessons/hosted-writer";
import { lessonIssues } from "../lessons/messages";
import * as jobs from "../lessons/jobs-postgres";
import { recoverStudioDispatch } from "../server/dispatch-recovery";
import { deleteLessonArtifacts } from "../lessons/artifacts";
import { startLessonRender, pollLessonRender, stopLessonRender } from "../lessons/render-connected";
import { HostedNarrationError, prepareHostedNarration, usesFalNarration } from "../media/hosted-narration";

/** Renew a writer's lease while it awaits a bounded provider response. */
async function whileLeased<T>(attemptId: string, work: () => Promise<T>) {
  let renewing = false;
  const timer = setInterval(() => {
    if (renewing) return;
    renewing = true;
    void jobs.heartbeat(attemptId).catch(() => {
      // All publication paths check the current lease again in Postgres.
      console.error("[lessons] lease renewal interrupted");
    }).finally(() => { renewing = false; });
  }, 15_000);
  try { return await work(); }
  finally { clearInterval(timer); }
}

export async function cleanLessonAttempts(limit = 2) {
  // Each item can spend 30 seconds stopping its Sandbox and 45 seconds on
  // storage. Bound the batch within the route's 300-second deployment limit;
  // remaining claims are picked up by the next durable maintenance invocation.
  for (let i = 0; i < Math.min(limit, 2); i++) {
    const task = await jobs.claimCleanup();
    if (!task) break;
    try {
      if (task.sandbox) await stopLessonRender(task.sandbox);
      // A crash during creation may not have returned a handle. The database
      // keeps that slot and delays cleanup until its bounded runtime expires.
      if (task.launchPending && !task.sandbox && Date.now() < new Date(task.cleanupAfter).getTime()) {
        await jobs.finishCleanup(task.attemptId, task.claimId, { stopped: false });
        continue;
      }
      await deleteLessonArtifacts(task.attemptId);
      await jobs.finishCleanup(task.attemptId, task.claimId, { stopped: true });
    } catch {
      await jobs.finishCleanup(task.attemptId, task.claimId, { stopped: false, error: true });
    }
  }
}

async function cleanupAndCheckQueue() {
  await cleanLessonAttempts();
  return jobs.hasClaimableJob();
}

/** Each function owns one database-fenced attempt, not the lifetime of an HTTP request. */
export const lessonGeneration = inngest.createFunction(
  {
    id: "lesson-generation",
    name: "Create an educational video",
    triggers: [{ event: EVENTS.lessonRequested }],
    concurrency: { limit: 2 },
    retries: 2,
  },
  async ({ step }) => {
    const task = await step.run("claim", () => jobs.claimJob());
    if (!task) return { state: "idle" };
    const { attemptId } = task;
    const reuseNarration = !!(task.job.captionOnly || task.job.visualOnly);
    const writerAllowed = lessonWriterAllowedFor(task.owner);
    const fal = usesFalNarration();
    const singleFalAttempt = fal && writerAllowed && !reuseNarration;
    const paidPilot = !!process.env.VIDLASH_LESSON_WRITER_OWNER?.trim() && writerAllowed;
    const written = await step.run("write", async () => {
      if (!await jobs.heartbeat(attemptId)) return null;
      const current = await jobs.loadAttempt(attemptId);
      if (!current) return null;
      try {
        return await whileLeased(attemptId, async () => {
          if (!current.job.lesson && !writerAllowed)
            throw new LessonError(lessonIssues.unavailable);
          const write = () => writeLesson(current.job, current.parentLesson ?? undefined,
            async (stage, progress) => {
              if (!await jobs.checkpoint(attemptId, { stage, progress }))
                throw new LessonError("This video was cancelled.", 409);
            });
          const lesson = current.job.lesson ?? await (paidPilot ? withHostedWriterCallLimit(2, write) : write());
          if (!await jobs.checkpoint(attemptId, { lesson, stage: "Preparing illustrations", progress: 25 })) return null;
          return lesson;
        });
      } catch (error) {
        await jobs.failJob(attemptId, error instanceof LessonError ? error.message : lessonIssues.render);
        return null;
      }
    });
    if (!written) {
      if (await step.run("cleanup-unwritten", cleanupAndCheckQueue))
        await step.sendEvent("next-unwritten", { name: EVENTS.lessonRequested, data: {} });
      return { state: "stopped" };
    }
    const handle = await step.run("start-render", async () => {
      if (!await jobs.heartbeat(attemptId)) return null;
      const launch = await jobs.getSandboxLaunchState(attemptId);
      if (launch?.sandbox) return launch.sandbox;
      // A replay of an unacknowledged launch must not pay for speech again.
      if (!launch || launch.launch_pending) return null;
      try {
        const started = await whileLeased(attemptId, async () => {
          if (!reuseNarration && !await jobs.checkpoint(attemptId, { stage: "Recording narration", progress: 28 })) return null;
          // Reserve the attempt before the paid call. A replay after an
          // ambiguous worker exit must not submit the same script again.
          if (singleFalAttempt && !await jobs.reserveNarration(attemptId)) return null;
          const narration = reuseNarration || (fal && !writerAllowed) ? undefined : await prepareHostedNarration(written);
          if (!await jobs.beginSandboxLaunch(attemptId)) return null;
          return startLessonRender({
            attemptId, lesson: written, duration: task.job.duration, captionStyle: task.job.captionStyle,
            parentManifest: narration ? undefined : task.parentManifest ?? undefined, reuseNarration,
          }, narration);
        });
        if (!started) return null;
        if (!await jobs.setSandboxHandle(attemptId, started)) {
          await stopLessonRender(started);
          return null;
        }
        return started;
      } catch (error) {
        const narrationFailed = error instanceof HostedNarrationError;
        await jobs.failJob(attemptId, narrationFailed ? lessonIssues.narration : lessonIssues.render,
          { retryable: !narrationFailed && !singleFalAttempt });
        return null;
      }
    });
    let state = "stopped";
    if (handle) {
      state = "timeout";
      for (let i = 0; i < 100; i++) {
        await step.sleep(`render-wait-${i}`, "15s");
        const result = await step.run(`render-poll-${i}`, async () => {
          if (!await jobs.heartbeat(attemptId)) return { state: "cancelled" } as const;
          const progress = await pollLessonRender(attemptId, handle);
          if (progress.state === "running") {
            await jobs.checkpoint(attemptId, { stage: progress.stage, progress: progress.progress });
          } else if (progress.state === "done") {
            const published = await jobs.completeJob(attemptId, progress.manifest, progress.timeline);
            if (!published) return { state: "cancelled" } as const;
          } else {
            await jobs.failJob(attemptId, lessonIssues.render, { retryable: !singleFalAttempt });
          }
          return { state: progress.state };
        });
        if (result.state !== "running") { state = result.state; break; }
      }
      await step.run("stop-render", () => stopLessonRender(handle));
      if (state === "timeout") await step.run("timeout", () => jobs.failJob(attemptId, lessonIssues.interrupted));
    }
    if (await step.run("cleanup", cleanupAndCheckQueue))
      await step.sendEvent("next", { name: EVENTS.lessonRequested, data: {} });
    return { state };
  },
);

/** Recovery, expiry and failed deletion retry continue when nobody has the app open. */
export const lessonMaintenance = inngest.createFunction(
  {
    id: "lesson-maintenance",
    name: "Recover and expire educational videos",
    triggers: [{ cron: "*/15 * * * *" }],
    concurrency: { limit: 1 },
    retries: 2,
  },
  async ({ step }) => {
    if (process.env.VIDLASH_OFFLINE === "1") return { state: "offline" };
    const canStart = await step.run("recover", async () => {
      await jobs.recoverJobs();
      return cleanupAndCheckQueue();
    });
    if (canStart) await step.sendEvent("wake", { name: EVENTS.lessonRequested, data: {} });
    await step.run("recover-studio-dispatch", () => recoverStudioDispatch());
    return { state: "ready" };
  },
);
