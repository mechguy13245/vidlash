import "server-only";
import { expireJobs, needsWorker, work } from "./jobs";

// Both the scheduled sweep and Next's after() can wake this worker. The
// database lease serializes claims across processes, including on restart.
export async function drainQueue() {
  if (process.env.VIDLASH_OFFLINE !== "1") return;
  await expireJobs();
  if (!needsWorker()) return;
  const { renderLesson } = await import("./render");
  while (await work(renderLesson)) {
    if (!needsWorker()) break;
  }
}

export function watchQueue() {
  if (process.env.VIDLASH_OFFLINE !== "1") return;
  const state = globalThis as typeof globalThis & { vidlashSweep?: NodeJS.Timeout };
  if (state.vidlashSweep) return;
  // Keep expiring jobs and retrying cleanup during a long encode or a busy
  // queue. SQLite leases prevent concurrent claims for the same work.
  async function sweep() {
    try {
      await drainQueue();
    } catch (error) {
      console.error("[lessons] queue maintenance failed", error instanceof Error ? error.name : "Error");
    }
  }
  void sweep();
  state.vidlashSweep = setInterval(sweep, 30_000);
  state.vidlashSweep.unref();
}
