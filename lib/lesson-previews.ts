import { EXAMPLES } from "./lessons/types";

export type LessonPreview = {
  id: string;
  title: string;
  question: string;
  language?: "es";
};

export const featuredPreviews: LessonPreview[] = [
  { id: "0", title: "How do rainbows form?", question: EXAMPLES[0] },
  {
    id: "pizza",
    title: "How many slices are left?",
    question: "A pizza has 8 slices. I eat 3. Show my child a picture of the pizza and how many slices are left.",
  },
  { id: "daytime-moon", title: "Why can you see the Moon by day?", question: "Why can I see the Moon during the day?" },
  { id: "barcos", title: "¿Por qué flotan los barcos?", question: "¿Por qué flotan los barcos?", language: "es" },
];

export const morePreviews: LessonPreview[] = [
  { id: "condensation", title: "Why does a cold glass get wet?", question: "Why does water form on the outside of a cold glass?" },
  { id: "ai", title: "What is AI?", question: "What is AI?" },
  { id: "1", title: "Why does thunder come after lightning?", question: EXAMPLES[1] },
  { id: "2", title: "Why does metal feel colder than wood?", question: EXAMPLES[2] },
  { id: "3", title: "What makes bread rise?", question: EXAMPLES[3] },
];

export const authPreviews = featuredPreviews.slice(1, 3);
export const moreAuthPreviews = [...featuredPreviews, ...morePreviews]
  .filter(preview => !authPreviews.some(item => item.id === preview.id));
