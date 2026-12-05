/**
 * Simulated AI pipeline for the frontend build.
 *
 * Each function has the shape the real backend will expose (Mastra Script
 * Agent, the generateScene workflow), so the UI can switch to real calls
 * without changing. Nothing here calls a model or a paid API.
 */
import { SCENE_IMAGES, WORDS_PER_SECOND } from "./presets";
import type { Brief, Scene, SceneStage, Script, Word } from "./types";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const HOOKS: Record<Brief["tone"], (t: string, d: number) => string> = {
  funny: (t, d) =>
    `Everyone nods when someone says ${t}. Nobody actually knows what it means. Let's fix that in ${d} seconds.`,
  eli5: (t) =>
    `Imagine explaining ${t} to a five-year-old. Good news: that's exactly what we're about to do.`,
  fast: (t, d) => `${t}. ${d} seconds. Zero fluff. Let's go.`,
  story: (t) =>
    `It's 2 a.m. You have one job: finally understand ${t}. Here's what happens next.`,
};

const OUTROS: Record<Brief["tone"], (t: string) => string> = {
  funny: (t) =>
    `So next time someone says ${t}, you can nod and actually mean it. You're welcome.`,
  eli5: (t) =>
    `And that's ${t}. Big word, simple idea. Now you can explain it too.`,
  fast: (t) => `That's ${t}. Save this, you'll need it later.`,
  story: (t) =>
    `The sun comes up. You finally get ${t}. And honestly? It was simpler than you thought.`,
};

const BEATS: { line: (t: string) => string; visual: string }[] = [
  {
    line: (t) =>
      `First, the big idea. ${t} exists to solve one annoying problem, and everything else is detail.`,
    visual: "Bold title card with the topic, the character pointing at it",
  },
  {
    line: () =>
      `Think of it like a busy restaurant. Orders come in, someone checks them, and the kitchen only cooks what's verified.`,
    visual: "Cartoon restaurant kitchen with order tickets flying in",
  },
  {
    line: () =>
      `Step by step: something asks, something checks, and something answers. That loop is the whole trick.`,
    visual: "Simple three-step diagram with glowing arrows",
  },
  {
    line: () =>
      `The part people get wrong? They skip the checking step. That's exactly where things break.`,
    visual: "Red warning sign over a cracked step in the diagram",
  },
];

export async function generateScript(brief: Brief): Promise<Script> {
  await sleep(1400);
  const topic = brief.topic.trim() || "this topic";
  const count = brief.duration === 30 ? 4 : 6;
  const middle = BEATS.slice(0, count - 2);
  const scenes: Scene[] = [
    {
      dialogue: HOOKS[brief.tone](topic, brief.duration),
      visual: "Close-up of the character, raised eyebrow, topic text slams in",
    },
    ...middle.map((b) => ({ dialogue: b.line(topic), visual: b.visual })),
    {
      dialogue: OUTROS[brief.tone](topic),
      visual: "Character winks at camera, topic recap card fades in",
    },
  ].map((s) => ({ ...s, id: crypto.randomUUID(), status: "idle", progress: 0 }));
  return {
    title: `${capitalize(topic)} in ${brief.duration} seconds`,
    version: 1,
    scenes,
  };
}

export type SceneResult = Pick<Scene, "image" | "seconds" | "words">;

/**
 * Simulates the generateScene workflow: voice (with word timings) →
 * visuals → talking clip (only for hybrid talking scenes).
 */
export async function generateScene(
  scene: Scene,
  opts: { talking: boolean; speed: number; seed: string },
  onStage: (stage: SceneStage, progress: number) => void,
): Promise<SceneResult> {
  onStage("voice", 10);
  await sleep(700 + Math.random() * 500);
  const words = timeWords(scene.dialogue, opts.speed);
  onStage("visuals", 45);
  await sleep(900 + Math.random() * 700);
  if (opts.talking) {
    onStage("clip", 70);
    await sleep(1400 + Math.random() * 900);
  }
  onStage(opts.talking ? "clip" : "visuals", 100);
  const image = SCENE_IMAGES[hash(opts.seed) % SCENE_IMAGES.length];
  return {
    image,
    words,
    seconds: words.length ? words[words.length - 1].end + 0.3 : 2,
  };
}

function timeWords(text: string, speed: number): Word[] {
  const per = 1 / (WORDS_PER_SECOND * speed);
  let t = 0.15;
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      const len = per * (0.7 + Math.min(w.length, 12) / 20);
      const pause = /[.!?]$/.test(w) ? per * 0.6 : /[,;:]$/.test(w) ? per * 0.3 : 0;
      const word = { text: w, start: t, end: t + len };
      t += len + pause;
      return word;
    });
}

export function hash(s: string) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h;
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
