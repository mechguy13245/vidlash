import type { Lesson, LessonJob } from "./types";

export type ArtifactManifest = Record<string, { pathname: string; size: number; contentType: string }>;
export type SandboxHandle = { sandboxId: string; cmdId: string; alignedNarration?: true };
export type LessonTimeline = { sceneStarts: number[]; seconds: number };
export type ClaimedLesson = {
  owner: string;
  job: LessonJob;
  attemptId: string;
  parentManifest: ArtifactManifest | null;
  parentLesson: Lesson | null;
  sandbox: SandboxHandle | null;
};
export type CleanupTask = {
  attemptId: string;
  prefix: string;
  sandbox: SandboxHandle | null;
  claimId: string;
  launchPending: boolean;
  cleanupAfter: string;
};

export const REQUIRED_LESSON_ARTIFACTS = {
  "video.mp4": "video/mp4",
  "preview.mp4": "video/mp4",
  "poster.jpg": "image/jpeg",
  "captions.vtt": "text/vtt",
  "transcript.txt": "text/plain",
} as const;
export const LESSON_WORD_TIMING_FILE = "word-timing.json";
export const MAX_WORD_TIMING_BYTES = 2 * 1024 * 1024;
export const MAX_VOICE_BYTES = 8 * 1024 * 1024;
export const MAX_ARTIFACT_BYTES = 256 * 1024 * 1024;
export const MAX_VOICE_FILES = 64;
const attemptPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function lessonArtifactPrefix(attemptId: string) {
  if (!attemptPattern.test(attemptId)) throw new Error("Invalid lesson attempt.");
  return `vidlash/lessons/${attemptId}/`;
}

/** Pathnames are server-selected private objects, never URLs or client paths. */
export function validateArtifactManifest(attemptId: string, value: unknown): ArtifactManifest {
  const prefix = lessonArtifactPrefix(attemptId);
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid lesson artifacts.");
  const entries = Object.entries(value);
  if (entries.length > MAX_VOICE_FILES + Object.keys(REQUIRED_LESSON_ARTIFACTS).length + 1) throw new Error("Too many lesson artifacts.");
  const manifest: ArtifactManifest = {};
  let total = 0, voices = 0, voiceBytes = 0;
  for (const [name, raw] of entries) {
    const voice = /^\.voice\/[0-9a-f]{64}\.wav$/.test(name);
    const mime = Object.hasOwn(REQUIRED_LESSON_ARTIFACTS, name)
      ? REQUIRED_LESSON_ARTIFACTS[name as keyof typeof REQUIRED_LESSON_ARTIFACTS]
      : voice ? "audio/wav" : name === LESSON_WORD_TIMING_FILE ? "application/json" : null;
    if (!mime || !raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid lesson artifact.");
    const artifact = raw as Record<string, unknown>;
    if (artifact.pathname !== prefix + name || artifact.contentType !== mime ||
      !Number.isSafeInteger(artifact.size) || Number(artifact.size) <= 0) throw new Error("Invalid lesson artifact.");
    if (name === LESSON_WORD_TIMING_FILE && Number(artifact.size) > MAX_WORD_TIMING_BYTES)
      throw new Error("Oversized lesson word timings.");
    total += Number(artifact.size);
    if (voice) { voices++; voiceBytes += Number(artifact.size); }
    manifest[name] = { pathname: artifact.pathname as string, size: Number(artifact.size), contentType: mime };
  }
  if (total > MAX_ARTIFACT_BYTES || voices > MAX_VOICE_FILES || voiceBytes > MAX_VOICE_BYTES ||
    Object.keys(REQUIRED_LESSON_ARTIFACTS).some(name => !Object.hasOwn(manifest, name))) {
    throw new Error("Incomplete or oversized lesson artifacts.");
  }
  return manifest;
}
