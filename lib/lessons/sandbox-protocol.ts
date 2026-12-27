import { z } from "zod";
import { CAPTION_STYLES } from "./caption-styles";
import { VISUAL_THEMES } from "./visual-themes";
import { TEMPLATE_IDS } from "./templates";
import { validateStoryPlan, type Lesson } from "./types";
import { type ArtifactManifest, type LessonTimeline, lessonArtifactPrefix, validateArtifactManifest } from "./connected-types";

export const LESSON_SANDBOX_TIMEOUT = 25 * 60_000;
export const LESSON_WORKER_DIRECTORY = "/vercel/sandbox/vidlash-lesson";
export const LESSON_WORK_DIRECTORY = "/vercel/sandbox/lesson-work";
export const LESSON_PROGRESS_FILE = LESSON_WORK_DIRECTORY + "/progress.json";
export const MAX_WORKER_MESSAGE_BYTES = 64 * 1024;
export const LESSON_ESPEAK_PATH = "/usr/local/bin/espeak-ng";

const lessonSchema = z.object({
  title: z.string().min(1).max(200),
  theme: z.enum(VISUAL_THEMES).optional(),
  template: z.enum(TEMPLATE_IDS).optional(),
  storyPlan: z.unknown().optional(),
  scenes: z.array(z.object({
    heading: z.string().min(1).max(200), narration: z.string().min(1).max(1500), visual: z.string().max(3000),
  }).strict()).min(1).max(20),
  sources: z.array(z.string().max(2048)).max(50),
  matched: z.boolean().optional(),
  mode: z.enum(["sample", "generated", "notes", "calculated", "reference"]),
}).strict();
const requestSchema = z.object({
  version: z.literal(1).default(1), attemptId: z.string(), lesson: lessonSchema,
  duration: z.union([z.literal(30), z.literal(60)]), captionStyle: z.enum(CAPTION_STYLES).optional(),
  parentManifest: z.record(z.string(), z.unknown()).optional(), reuseNarration: z.boolean().default(false),
}).strict();

export type LessonRenderRequest = {
  attemptId: string; lesson: Lesson; duration: 30 | 60; captionStyle?: (typeof CAPTION_STYLES)[number];
  parentManifest?: ArtifactManifest; reuseNarration?: boolean;
};

export function parseLessonRenderRequest(value: unknown): LessonRenderRequest & { version: 1 } {
  const parsed = requestSchema.parse(value);
  lessonArtifactPrefix(parsed.attemptId);
  let parentManifest: ArtifactManifest | undefined;
  if (parsed.parentManifest) {
    const first = Object.values(parsed.parentManifest)[0] as { pathname?: unknown } | undefined;
    const attempt = typeof first?.pathname === "string" ? /^vidlash\/lessons\/([^/]+)\//.exec(first.pathname)?.[1] : undefined;
    if (!attempt || attempt === parsed.attemptId) throw new Error("Invalid parent artifacts.");
    parentManifest = validateArtifactManifest(attempt, parsed.parentManifest);
  }
  if (parsed.reuseNarration && !parentManifest) throw new Error("Original narration is unavailable.");
  const { storyPlan: rawPlan, ...lesson } = parsed.lesson;
  const storyPlan = lesson.template === "story" ? validateStoryPlan(rawPlan, lesson.scenes) : undefined;
  return { ...parsed, lesson: storyPlan ? { ...lesson, storyPlan } : lesson, parentManifest };
}

export type LessonRenderProgress =
  | { state: "running"; stage: string; progress: number }
  | { state: "done"; manifest: ArtifactManifest; timeline: LessonTimeline }
  | { state: "failed"; message: string };

export function parseLessonRenderProgress(attemptId: string, value: unknown): LessonRenderProgress {
  const envelope = z.object({
    version: z.literal(1), attemptId: z.literal(attemptId),
    state: z.enum(["running", "done", "failed"]),
    stage: z.string().min(1).max(120).optional(), progress: z.number().min(0).max(99).optional(),
    manifest: z.unknown().optional(), timeline: z.unknown().optional(),
  }).strict().parse(value);
  if (envelope.state === "failed") return { state: "failed", message: "The video renderer could not finish." };
  if (envelope.state === "running") {
    if (!envelope.stage || envelope.progress === undefined) throw new Error("Invalid render progress.");
    return { state: "running", stage: envelope.stage, progress: envelope.progress };
  }
  const timeline = z.object({
    seconds: z.number().positive().max(1200), sceneStarts: z.array(z.number().min(0)).min(1).max(20),
  }).strict().parse(envelope.timeline);
  if (timeline.sceneStarts[0] !== 0 || timeline.sceneStarts.some((start, i) => start >= timeline.seconds || (i > 0 && start <= timeline.sceneStarts[i - 1])))
    throw new Error("Invalid render timeline.");
  return { state: "done", manifest: validateArtifactManifest(attemptId, envelope.manifest), timeline };
}
