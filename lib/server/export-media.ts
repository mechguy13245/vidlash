import "server-only";
import { LessonError } from "@/lib/lessons/author";
import { artifactDirectory, getJob } from "@/lib/lessons/jobs";
import { serveFile } from "@/lib/lessons/serve";
import { readStudioVideo } from "@/lib/media/storage";
import { store, type RunRecord } from "./store";

export function isPrivateVideo(run: RunRecord) {
  return run.kind === "video" && run.status === "done" &&
    (run.output as { storage?: string } | null)?.storage === "authenticated";
}

/** The export endpoint authorizes the plan and debits only after reading this file. */
export async function exportMedia(
  owner: string, id: string, file: "video.mp4" | "transcript.txt" | "captions.vtt",
): Promise<Response> {
  if (process.env.VIDLASH_OFFLINE !== "1") {
    const run = await store.getRun(id);
    if (run?.userId === owner && run.kind === "video") {
      if (!isPrivateVideo(run) || file !== "video.mp4") throw new LessonError("File not found.", 404);
      return readStudioVideo(run.id, null);
    }
  }
  // Local Studio and the creator share the same per-owner, expiring library.
  // artifactDirectory requires a completed job and an active render attempt.
  const directory = artifactDirectory(owner, id);
  return serveFile(null, directory, file, getJob(owner, id).lesson?.title ?? "lesson");
}
