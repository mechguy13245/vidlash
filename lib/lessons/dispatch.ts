import "server-only";
import { inngest, EVENTS } from "../inngest/client";

/** Replays of a submission use the same delivery ID. */
export async function wakeLessonQueue(jobId: string) {
  if (process.env.VIDLASH_OFFLINE === "1") return;
  await inngest.send({
    id: `lesson-wake:${jobId}:0`,
    name: EVENTS.lessonRequested,
    data: {},
  });
}
