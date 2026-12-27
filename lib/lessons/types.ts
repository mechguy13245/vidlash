import { z } from "zod";
import type { CaptionStyle } from "./caption-styles";
import type { VideoTemplate } from "./templates";
import type { VisualTheme } from "./visual-themes";

export const EXAMPLES = [
  "How do rainbows form?",
  "Why do we see lightning before we hear thunder?",
  "Why does metal feel colder than wood in the same room?",
  "What makes bread rise?",
];

export type Catalog = { subject: string; questions: string[] }[];
export const questionKey = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[.?!]+$/, "")
    .replace(/\s+/g, " ");

export type LessonScene = { heading: string; narration: string; visual: string };

export const STORY_ACTIONS = ["observe", "approach", "compare", "reveal", "replace", "return"] as const;
export const STORY_VIEWPOINTS = ["context", "detail"] as const;
const storyPlan = /* @__PURE__ */ (() => {
  const subjectId = z.string().regex(/^[a-z][a-z0-9-]{0,31}$/);
  const storyLabel = z.string().trim().min(1).max(32).regex(/^[\p{L}\p{N}][\p{L}\p{N} .,!'’()\-–°%/+]*$/u);
  const spokenPhrase = z.string().trim().min(2).max(180);
  return z.strictObject({
    version: z.literal(1),
    subjectId,
    openingQuestion: spokenPhrase,
    finalAnswer: spokenPhrase,
    beats: z.array(z.strictObject({
      scene: z.number().int().nonnegative(),
      subjectId,
      initialState: storyLabel,
      action: z.enum(STORY_ACTIONS),
      result: storyLabel,
      viewpoint: z.enum(STORY_VIEWPOINTS),
      spokenPhrase,
    })).min(3).max(16),
  });
})();
export type StoryPlan = z.infer<typeof storyPlan>;
export type StoryBeat = StoryPlan["beats"][number];

const spokenWords = (text: string) => (text.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).join(" ");

/** Discard unusable plans while keeping the approved script and diagram fallback. */
export function validateStoryPlan(value: unknown, scenes: LessonScene[]): StoryPlan | undefined {
  const parsed = storyPlan.safeParse(value);
  if (!parsed.success) return;
  const plan = parsed.data;
  const narration = scenes.map(scene => " " + spokenWords(scene.narration) + " ");
  const opening = " " + spokenWords(plan.openingQuestion) + " ";
  const answer = " " + spokenWords(plan.finalAnswer) + " ";
  if (!plan.openingQuestion.endsWith("?") || opening === answer || answer === "  " ||
    !narration.slice(0, 2).some(scene => scene.includes(opening)) || !narration.at(-1)?.includes(answer)) return;
  const first = plan.beats[0];
  const last = plan.beats[plan.beats.length - 1];
  if (first.scene !== 0 || last.scene !== scenes.length - 1 ||
    !["reveal", "return", "replace"].includes(last.action) ||
    !plan.beats.some(beat => beat.action === "reveal") ||
    spokenWords(first.initialState) === spokenWords(last.result)) return;
  let previous: StoryBeat | undefined;
  let previousEnd = 0;
  for (const beat of plan.beats) {
    const phrase = " " + spokenWords(beat.spokenPhrase) + " ";
    const sameScene = beat.scene === previous?.scene;
    const offset = narration[beat.scene]?.indexOf(phrase, sameScene ? previousEnd : 0) ?? -1;
    if (beat.subjectId !== plan.subjectId || offset < 0 || phrase === "  " ||
      (previous && (beat.scene < previous.scene || beat.scene > previous.scene + 1 ||
        spokenWords(beat.initialState) !== spokenWords(previous.result)))) return;
    previous = beat;
    previousEnd = offset + phrase.length - 1;
  }
  return plan;
}

export type Lesson = {
  title: string;
  theme?: VisualTheme;
  template?: VideoTemplate;
  storyPlan?: StoryPlan;
  scenes: LessonScene[];
  sources: string[];
  matched?: boolean;
  mode: "sample" | "generated" | "notes" | "calculated" | "reference";
};
export const FEEDBACK = ["helpful", "unclear", "inaccurate", "emotionally-inappropriate", "misleading-visuals"] as const;
export type LessonFeedback = (typeof FEEDBACK)[number];
export type LessonJob = {
  feedback?: LessonFeedback;
  id: string;
  prompt: string;
  duration: 30 | 60;
  template?: VideoTemplate;
  captionStyle?: CaptionStyle;
  captionOnly?: true;
  visualOnly?: true;
  parentId?: string;
  status: "queued" | "running" | "done" | "failed";
  queuePosition?: number;
  stage: string;
  progress: number;
  sceneStarts?: number[];
  seconds?: number;
  error?: string;
  /** Set on a failed job only when its store recorded a refund of this job's own charge. */
  refunded?: true;
  createdAt: string;
  lesson?: Lesson;
};
