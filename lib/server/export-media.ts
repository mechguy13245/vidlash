import "server-only";
import { LessonError } from "@/lib/lessons/author";
import { readArtifact } from "@/lib/lessons/service";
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
      if (isPrivateVideo(run)) {
        if (file !== "video.mp4") throw new LessonError("File not found.", 404);
        return readStudioVideo(run.id, null);
      }
      if (run.status !== "done" || (run.input as { studioEngine?: string })?.studioEngine !== "teaching")
        throw new LessonError("File not found.", 404);
    }
  }
  return readArtifact(owner, id, null, file);
}
