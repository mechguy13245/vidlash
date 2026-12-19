import type { CaptionStyle, Tone } from "./types";
import type { CaptionStyle as LessonCaptionStyle } from "@/lib/lessons/caption-styles";

export const TONES: { id: Tone; label: string; hint: string }[] = [
  { id: "funny", label: "Funny", hint: "A joke in each scene" },
  { id: "eli5", label: "Simple", hint: "Everyday language and one analogy" },
  { id: "fast", label: "Technical", hint: "More detail at a faster pace" },
  { id: "story", label: "Story", hint: "A short story that illustrates the idea" },
];

export type Preset = {
  id: string;
  name: string;
  tagline: string;
  emoji: string;
  gradient: [string, string];
  voiceId: string;
};

/** Original archetypes only. No copyrighted characters (PID §6). */
export const PRESETS: Preset[] = [
  {
    id: "dad",
    name: "Sarcastic Suburban Dad",
    tagline: "Dry, conversational voice",
    emoji: "🧔",
    gradient: ["#f4b183", "#c8203a"],
    voiceId: "deadpan",
  },
  {
    id: "cat",
    name: "Futuristic Gadget Cat",
    tagline: "Bright voice",
    emoji: "🐱",
    gradient: ["#9ad4f5", "#4a6cf7"],
    voiceId: "bright",
  },
  {
    id: "vigilante",
    name: "Brooding Rooftop Vigilante",
    tagline: "Low, gravelly voice",
    emoji: "🌃",
    gradient: ["#5b5f7a", "#211a17"],
    voiceId: "gravel",
  },
  {
    id: "wizard",
    name: "Wise Tech Wizard",
    tagline: "Calm voice",
    emoji: "🧙",
    gradient: ["#c7a6f5", "#6b3fa0"],
    voiceId: "wise",
  },
];

export const CAPTION_STYLES: {
  id: CaptionStyle;
  label: string;
  wordsPerPage: number;
}[] = [
  { id: "pop", label: "Bold Pop", wordsPerPage: 3 },
  { id: "hormozi", label: "Hormozi", wordsPerPage: 2 },
  { id: "minimal", label: "Minimal", wordsPerPage: 6 },
];

// Keep the existing Studio draft and /api/videos identifiers compatible
// with the connected renderer. Local Studio uses the lesson renderer.
export const LOCAL_CAPTIONS: Record<CaptionStyle, LessonCaptionStyle> = {
  pop: "pop",
  hormozi: "marker",
  minimal: "classic",
};

export function studioCaptionStyle(style: LessonCaptionStyle): CaptionStyle {
  return CAPTION_STYLES.find(({ id }) => LOCAL_CAPTIONS[id] === style)!.id;
}

/** Local scenery placeholders for offline plumbing tests. Not lesson artwork. */
export const SCENE_IMAGES = [
  "/studio/space.jpg",
  "/studio/city.jpg",
  "/studio/forest.jpg",
  "/studio/hero-studio.webp",
  "/studio/mountain.jpg",
  "/studio/ocean.jpg",
];

export const WORDS_PER_SECOND = 2.5;
// Match the ordered scene lists accepted by /api/assets and /api/videos.
export const MIN_SCENES = 2;
export const MAX_SCENES = 8;

export { COST, RENDER_COST, STARTING_CREDITS, USD_PER_CREDIT, assetsCost, fullVideoCredits, videoCost } from "@/lib/billing/pricing";

export function wordCount(text: string) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export function estimateSeconds(text: string, speed = 1) {
  return Math.max(2, wordCount(text) / (WORDS_PER_SECOND * speed));
}
