import { poster } from "@/lib/showcase";
import type { CaptionStyle, Tone } from "./types";

export const TONES: { id: Tone; label: string; hint: string }[] = [
  { id: "funny", label: "Funny", hint: "Sarcastic, punchy, a joke per scene" },
  { id: "eli5", label: "ELI5", hint: "Simple words, one analogy" },
  { id: "fast", label: "Fast tech", hint: "Dense, quick, zero fluff" },
  { id: "story", label: "Story", hint: "A tiny narrative with a payoff" },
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
    tagline: "Explains it like he's grilling.",
    emoji: "🧔",
    gradient: ["#f4b183", "#c8203a"],
    voiceId: "deadpan",
  },
  {
    id: "cat",
    name: "Futuristic Gadget Cat",
    tagline: "Has a gadget for everything.",
    emoji: "🐱",
    gradient: ["#9ad4f5", "#4a6cf7"],
    voiceId: "bright",
  },
  {
    id: "vigilante",
    name: "Brooding Rooftop Vigilante",
    tagline: "Explains it from the shadows.",
    emoji: "🌃",
    gradient: ["#5b5f7a", "#211a17"],
    voiceId: "gravel",
  },
  {
    id: "wizard",
    name: "Wise Tech Wizard",
    tagline: "Ancient wisdom. Modern stack.",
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

/** Placeholder scene visuals: frames from the team's own example Shorts. */
export const SCENE_IMAGES = [
  poster("5S0woo3yfyg", 540, 960, 3),
  poster("6fNRT8J063A", 540, 960, 3),
  poster("MIMeRFku8RA", 540, 960, 1),
  poster("nr_T6HCr4oM", 540, 960, 44),
  poster("uSZt-kEO3a0", 540, 960, 3),
  poster("e6hZ4KmvZt4", 540, 960, 3),
];

export const WORDS_PER_SECOND = 2.5;
export const MIN_SCENES = 4;
export const MAX_SCENES = 6;
export const STARTING_CREDITS = 120;

/**
 * Placeholder credit prices. Replace with real numbers after the
 * Milestone 0 cost measurements (see docs/build-plan.md §5). No lip-sync
 * (build-plan §10), so a scene is just voice + one image.
 */
export const COST = {
  script: 1,
  voice: 1,
  visuals: 2,
  render: 2,
};

/** Credits for the whole final video. */
export function videoCost(scenes: number) {
  return scenes * (COST.voice + COST.visuals) + COST.render;
}

export function wordCount(text: string) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export function estimateSeconds(text: string, speed = 1) {
  return Math.max(2, wordCount(text) / (WORDS_PER_SECOND * speed));
}
