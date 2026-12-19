import "server-only";
import { inngest, EVENTS } from "../inngest/client";

/** Library polling can wake a queue without generating an event per browser poll. */
export async function wakeLessonQueue(jobId?: string) {
  if (process.env.VIDLASH_OFFLINE === "1") return;
  const key = jobId ?? `sweep-${Math.floor(Date.now() / 30_000)}`;
  await inngest.send([0, 1].map(slot => ({
    id: `lesson-wake:${key}:${slot}`,
    name: EVENTS.lessonRequested,
    data: {},
  })));
}
