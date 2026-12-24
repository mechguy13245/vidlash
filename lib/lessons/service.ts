import "server-only";
import { LessonError, type LessonRequest } from "./author";
import type { LessonFeedback } from "./types";
import { isDatabaseConfigured } from "../db/connection";
import { hostedNarrationMode, usesFalNarration } from "../media/hosted-narration";
import { lessonWriterAllowedFor } from "./hosted-writer";

/** Offline libraries remain on this installation; signed-in libraries use Postgres. */
export const connectedLessons = () => process.env.VIDLASH_OFFLINE !== "1";

export function lessonServicesConfigured() {
  return !!(isDatabaseConfigured() && process.env.BLOB_READ_WRITE_TOKEN &&
    process.env.VIDLASH_LESSON_SANDBOX_SNAPSHOT_ID && process.env.INNGEST_EVENT_KEY &&
    process.env.INNGEST_SIGNING_KEY && process.env.INNGEST_DEV !== "1");
}

async function backend() {
  return connectedLessons() ? import("./jobs-postgres") : import("./jobs");
}

export async function startIdea(owner: string, request: LessonRequest) {
  if (connectedLessons() && (!lessonServicesConfigured() ||
    (!request.captionOnly && usesFalNarration() && lessonWriterAllowedFor(owner) && hostedNarrationMode() === "unavailable")))
    throw new LessonError("Video generation is temporarily unavailable. Please try again shortly.", 503);
  return (await backend()).startIdea(owner, request);
}

export async function getJob(owner: string, id: string) {
  return (await backend()).getJob(owner, id);
}

export async function listJobs(owner: string) {
  return (await backend()).listJobs(owner);
}

export async function setFeedback(owner: string, id: string, feedback: LessonFeedback | null) {
  return (await backend()).setFeedback(owner, id, feedback);
}

export async function deleteJob(owner: string, id: string, options = {}) {
  return (await backend()).deleteJob(owner, id, options);
}

export async function expireJobs() {
  if (connectedLessons()) return (await import("./jobs-postgres")).recoverJobs();
  return (await import("./jobs")).expireJobs();
}

export async function readArtifact(
  owner: string, id: string, request: Request | null,
  file: "video.mp4" | "preview.mp4" | "poster.jpg" | "transcript.txt" | "captions.vtt",
) {
  if (connectedLessons()) {
    const { ownedArtifacts } = await import("./jobs-postgres");
    const { readLessonArtifact } = await import("./artifacts");
    const { job, manifest } = await ownedArtifacts(owner, id);
    return readLessonArtifact(request, manifest, file === "preview.mp4" ? "video.mp4" : file, job.lesson?.title ?? "lesson");
  }
  const { artifactDirectory, getJob } = await import("./jobs");
  const { serveFile } = await import("./serve");
  const directory = artifactDirectory(owner, id);
  if (file === "preview.mp4") await (await import("./render")).ensurePreview(directory);
  return serveFile(request, directory, file, getJob(owner, id).lesson?.title ?? "lesson");
}

/** Only these two public-facing file names map to owner-authorized playback. */
export async function previewArtifact(owner: string, id: string, request: Request, file: string) {
  if (file !== "video.mp4" && file !== "poster.jpg") throw new LessonError("File not found.", 404);
  return readArtifact(owner, id, request, file === "video.mp4" ? "preview.mp4" : "poster.jpg");
}
