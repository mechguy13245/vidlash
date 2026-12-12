/** Props of the "Explainer" composition. Shared by the app (render input) and Remotion. */
export type CaptionStyle = "pop" | "hormozi" | "minimal";

export type ExplainerWord = { text: string; start: number; end: number };

export type ExplainerScene = {
  /** Absolute URL of the scene image. */
  image: string;
  /** Absolute URL of the scene's voice, or null for a silent scene. */
  audio: string | null;
  /** Word timings in seconds from the start of the scene. */
  words: ExplainerWord[];
  /** Spoken length in seconds; the scene lasts this plus pauseAfterMs. */
  seconds: number;
  pauseAfterMs: number;
  /** Words drawn in brand red. */
  emphasis: string[];
  /** Big text shown from the first frame (the hook). */
  title?: string;
  /** Character shots bob gently; concept shots only push in. */
  showCharacter: boolean;
};

export type ExplainerProps = {
  captionStyle: CaptionStyle;
  scenes: ExplainerScene[];
};

export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;

/** Frames a scene lasts (at least 1.5 s). */
export function sceneFrames(scene: ExplainerScene) {
  return Math.ceil(Math.max(1.5, scene.seconds + scene.pauseAfterMs / 1000) * FPS);
}

export function totalFrames(scenes: ExplainerScene[]) {
  return Math.max(1, scenes.reduce((sum, s) => sum + sceneFrames(s), 0));
}
