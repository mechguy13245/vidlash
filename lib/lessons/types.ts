import type { CaptionStyle } from "./caption-styles";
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
export type Lesson = {
  title: string;
  theme?: VisualTheme;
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
