import { poster } from "@/lib/showcase";
import type { CaptionStyle, Emotion, Scene, Tone } from "./types";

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

/** Browser speech settings used only for the demo voice preview. */
export const VOICES: {
  id: string;
  label: string;
  pitch: number;
  rate: number;
}[] = [
  { id: "deadpan", label: "Deadpan Dad", pitch: 0.85, rate: 1 },
  { id: "bright", label: "Bright & Bouncy", pitch: 1.45, rate: 1.08 },
  { id: "gravel", label: "Gravel Whisper", pitch: 0.55, rate: 0.9 },
  { id: "wise", label: "Calm Elder", pitch: 0.9, rate: 0.92 },
  { id: "narrator", label: "Clean Narrator", pitch: 1, rate: 1 },
];

export const EMOTIONS: { id: Emotion; label: string }[] = [
  { id: "calm", label: "Calm" },
  { id: "upbeat", label: "Upbeat" },
  { id: "deadpan", label: "Deadpan" },
  { id: "dramatic", label: "Dramatic" },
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

export const MUSIC_TRACKS = [
  { id: "lofi", label: "Lo-fi study" },
  { id: "upbeat", label: "Upbeat pop" },
  { id: "tension", label: "Tension build" },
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
 * Milestone 0 cost measurements (see docs/build-plan.md §5).
 */
export const COST = {
  script: 1,
  voice: 1,
  visuals: 2,
  talkingClip: 8,
  render: 2,
};

/** Hybrid lip-sync: only the hook and the outro get a talking clip. */
export function isTalkingScene(index: number, total: number) {
  return index === 0 || index === total - 1;
}

export function sceneCost(index: number, total: number) {
  return (
    COST.voice +
    COST.visuals +
    (isTalkingScene(index, total) ? COST.talkingClip : 0)
  );
}

export function wordCount(text: string) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export function estimateSeconds(text: string, speed = 1) {
  return Math.max(2, wordCount(text) / (WORDS_PER_SECOND * speed));
}

export function scenesNeedingWork(
  scenes: Scene[],
  hashOf: (s: Scene) => string,
) {
  return scenes.filter(
    (s) =>
      s.status !== "generating" &&
      s.status !== "queued" &&
      (s.status !== "ready" || s.generatedHash !== hashOf(s)),
  );
}
