import "server-only";
import { illustrated } from "./illustrated";
import { science } from "./science";
import { practical } from "./practical";
import { history } from "./history";
import type { ReferenceLesson } from "./types";
import type { Lesson } from "../types";
import { questionKey } from "../types";

export const collection = [
  { subject: "Science", lessons: [...science, ...illustrated] },
  { subject: "History", lessons: history },
  { subject: "Practical skills", lessons: practical },
];

export const catalog = collection.map(({ subject, lessons }) => ({
  subject,
  questions: lessons.map((lesson) => lesson.questions[0]),
}));

function makeLesson(entry: ReferenceLesson, duration: 30 | 60): Lesson {
  return {
    title: entry.title,
    mode: "reference",
    sources: [...entry.sources],
    scenes: entry.scenes.map(([heading, short, long, visual]) => ({
      heading,
      narration: duration === 30 ? short : long,
      visual,
    })),
  };
}

const entries = collection.flatMap((group) => group.lessons);
const index = new Map(
  entries.flatMap((entry) => entry.questions.map((q) => [questionKey(q), entry] as const)),
);

export function referenceLesson(prompt: string, duration: 30 | 60) {
  const entry = index.get(questionKey(prompt));
  if (entry) return makeLesson(entry, duration);
}

export function referenceRevision(parent: Lesson, instruction: string) {
  if (parent.mode !== "reference") return;
  const entry = entries.find((e) => e.title === parent.title);
  if (!entry) return;
  const edit = questionKey(instruction);
  if (/^(?:make (?:it|this) )?(?:shorter|simpler|more concise|30 seconds)$/.test(edit))
    return makeLesson(entry, 30);
  if (/^(?:make (?:it|this) )?(?:longer|more detailed|60 seconds|one minute)$/.test(edit))
    return makeLesson(entry, 60);
}
