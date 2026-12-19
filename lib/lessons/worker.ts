import "server-only";
import { expireJobs, needsWorker, work } from "./jobs";

// Both the scheduled sweep and Next's after() can wake this worker. The
// database lease serializes claims across processes, including on restart.
export async function drainQueue() {
  await expireJobs();
  if (!needsWorker()) return;
  const { renderLesson } = await import("./render");
  while (await work(renderLesson)) {
    if (!needsWorker()) break;
  }
}

export function watchQueue() {
  const state = globalThis as typeof globalThis & { vidlashSweep?: NodeJS.Timeout };
  if (state.vidlashSweep) return;
  let active = false;
  async function sweep() {
    if (active) return;
    active = true;
    try {
      await drainQueue();
    } catch (error) {
      console.error("[lessons] queue maintenance failed", error instanceof Error ? error.name : "Error");
    } finally {
      active = false;
    }
  }
  void sweep();
  state.vidlashSweep = setInterval(sweep, 30_000);
  state.vidlashSweep.unref();
}
