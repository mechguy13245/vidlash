import "server-only";
import { Sandbox } from "@vercel/sandbox";
import type { SandboxHandle } from "./connected-types";
import {
  LESSON_SANDBOX_TIMEOUT, LESSON_WORKER_DIRECTORY, LESSON_WORK_DIRECTORY, LESSON_PROGRESS_FILE,
  LESSON_ESPEAK_PATH, MAX_WORKER_MESSAGE_BYTES, parseLessonRenderRequest, parseLessonRenderProgress,
  type LessonRenderRequest, type LessonRenderProgress,
} from "./sandbox-protocol";

type RenderSandbox = Pick<Sandbox, "sandboxId" | "status" | "mkDir" | "writeFiles" | "runCommand" | "getCommand" | "readFile" | "stop">;
export type LessonSandboxClient = {
  create: (options: Parameters<typeof Sandbox.create>[0]) => Promise<RenderSandbox>;
  get: (options: Parameters<typeof Sandbox.get>[0]) => Promise<RenderSandbox>;
};

export function lessonRendererAvailable() {
  return process.env.VIDLASH_OFFLINE !== "1" && !!process.env.VIDLASH_LESSON_SANDBOX_SNAPSHOT_ID && !!process.env.BLOB_READ_WRITE_TOKEN;
}

function absent(error: unknown) {
  const code = error && typeof error === "object" && "code" in error ? error.code : null;
  return code === "sandbox_not_found" || code === "sandbox_stopped";
}

function validateHandle(handle: SandboxHandle) {
  if (!handle || !/^[a-zA-Z0-9_-]{1,200}$/.test(handle.sandboxId) || !/^[a-zA-Z0-9_-]{1,200}$/.test(handle.cmdId))
    throw new Error("Invalid lesson render handle.");
}

export function createLessonRenderer(client: LessonSandboxClient) {
  async function startLessonRender(input: LessonRenderRequest): Promise<SandboxHandle> {
    const request = parseLessonRenderRequest(input);
    if (!lessonRendererAvailable()) throw new Error("Connected lesson rendering is unavailable.");
    const content = Buffer.from(JSON.stringify(request));
    if (content.length > MAX_WORKER_MESSAGE_BYTES) throw new Error("The render request is too large.");
    // One bound covers creation and dispatch. No install or foreground render runs here.
    const signal = AbortSignal.timeout(90_000);
    const sandbox = await client.create({
      source: { type: "snapshot", snapshotId: process.env.VIDLASH_LESSON_SANDBOX_SNAPSHOT_ID! },
      timeout: LESSON_SANDBOX_TIMEOUT, resources: { vcpus: 4 }, signal,
    });
    try {
      await sandbox.mkDir(LESSON_WORK_DIRECTORY, { signal });
      await sandbox.writeFiles([{ path: LESSON_WORK_DIRECTORY + "/request.json", content }], { signal });
      const command = await sandbox.runCommand({
        cmd: "node", args: ["--conditions=react-server", LESSON_WORKER_DIRECTORY + "/runner.mjs", LESSON_WORK_DIRECTORY + "/request.json"],
        cwd: LESSON_WORKER_DIRECTORY, detached: true, signal,
        env: {
          NODE_ENV: "production", VIDLASH_OFFLINE: "1", VIDLASH_AI_LIVE: "0", VIDLASH_MEDIA_LIVE: "0",
          VIDLASH_LESSON_VOICE: "system", VIDLASH_ESPEAK_PATH: LESSON_ESPEAK_PATH,
          BLOB_READ_WRITE_TOKEN: process.env.BLOB_READ_WRITE_TOKEN!,
        },
      });
      const handle = { sandboxId: sandbox.sandboxId, cmdId: command.cmdId };
      validateHandle(handle);
      return handle;
    } catch {
      // The DB has already recorded this attempt and its maximum unknown lifetime.
      await sandbox.stop({ signal: AbortSignal.timeout(30_000) }).catch(() => {});
      throw new Error("Could not start the video renderer.");
    }
  }

  async function pollLessonRender(attemptId: string, handle: SandboxHandle): Promise<LessonRenderProgress> {
    validateHandle(handle);
    try {
      const signal = AbortSignal.timeout(30_000);
      const sandbox = await client.get({ sandboxId: handle.sandboxId, signal });
      if (sandbox.status !== "running") return { state: "failed", message: "The video renderer has stopped." };
      const command = await sandbox.getCommand(handle.cmdId, { signal });
      const stream = await sandbox.readFile({ path: LESSON_PROGRESS_FILE }, { signal });
      if (stream) {
        const chunks: Buffer[] = [];
        let size = 0;
        try {
          for await (const chunk of stream) {
            const data = Buffer.from(chunk);
            size += data.length;
            if (size > MAX_WORKER_MESSAGE_BYTES) throw new Error("Oversized renderer progress.");
            chunks.push(data);
          }
        } finally {
          if ("destroy" in stream && typeof stream.destroy === "function") stream.destroy();
        }
        const progress = parseLessonRenderProgress(attemptId, JSON.parse(Buffer.concat(chunks).toString("utf8")));
        if (progress.state !== "running") return progress;
        if (command.exitCode === null) return progress;
      } else if (command.exitCode === null) {
        return { state: "running", stage: "Preparing the renderer", progress: 26 };
      }
      return { state: "failed", message: "The video renderer stopped before publishing its result." };
    } catch (error) {
      if (absent(error)) return { state: "failed", message: "The video renderer has expired." };
      // Transport failures remain retryable by Inngest. Never expose provider diagnostics.
      throw new Error("Could not read video render progress.");
    }
  }

  async function stopLessonRender(handle: SandboxHandle) {
    validateHandle(handle);
    try {
      const signal = AbortSignal.timeout(30_000);
      const sandbox = await client.get({ sandboxId: handle.sandboxId, signal });
      if (["stopped", "failed", "aborted"].includes(sandbox.status)) return;
      await sandbox.stop({ signal });
      const stopped = await client.get({ sandboxId: handle.sandboxId, signal });
      if (!["stopped", "failed", "aborted"].includes(stopped.status))
        throw new Error("The video renderer is still stopping.");
    } catch (error) {
      if (!absent(error)) throw new Error("Could not confirm that the video renderer stopped.");
    }
  }
  return { startLessonRender, pollLessonRender, stopLessonRender };
}

export const { startLessonRender, pollLessonRender, stopLessonRender } = createLessonRenderer(Sandbox);
