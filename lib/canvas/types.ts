import type { StoryboardScene } from "@/lib/ai/schemas";

export type Tone = "funny" | "eli5" | "fast" | "story";
export type Duration = 30 | 60;
export type CaptionStyle = "pop" | "minimal" | "hormozi";
export type Emotion = "calm" | "upbeat" | "deadpan" | "dramatic";

export type Brief = {
  topic: string;
  duration: Duration;
  tone: Tone;
  language: "en";
};

export type Word = { text: string; start: number; end: number };

export type SceneStatus = "idle" | "queued" | "generating" | "ready" | "failed";
export type SceneStage = "voice" | "visuals" | "clip";

export type Scene = {
  id: string;
  dialogue: string;
  visual: string;
  status: SceneStatus;
  stage?: SceneStage;
  progress: number;
  image?: string;
  seconds?: number;
  words?: Word[];
  /** Hash of the inputs used for the last successful generation. */
  generatedHash?: string;
  error?: string;
  /** From the script pipeline: the scene's beat, frame text and keyword(s). */
  beat?: string;
  onScreenText?: string;
  emphasis?: string[];
  /** Storyboard row (shot, camera, emotion, cue word) for the visual prompt. */
  storyboard?: StoryboardScene;
  /** The visual text the storyboard was made for; editing the visual drops it. */
  storyboardVisual?: string;
  /** Generated media URLs. */
  audio?: string;
  clip?: string;
};

export type Script = {
  /** Stable across local edits. A new server script creates a new revision. */
  runId?: string;
  title: string;
  version: number;
  scenes: Scene[];
};

export type Character =
  | { kind: "preset"; presetId: string }
  | { kind: "custom"; name: string; image: string; consent: boolean };

export type Voice = {
  voiceId: string;
  speed: number;
  emotion: Emotion;
};

export type ExportSettings = {
  captionStyle: CaptionStyle;
  music: boolean;
  musicTrack: string;
  volume: number;
};

export type FinalVideo = {
  status: "idle" | "making" | "ready" | "failed";
  stage: string;
  progress: number;
  runId?: string;
  /** videoInputHash of the script, character and caption style it was made from. */
  madeFor?: string;
  /** Credits held for this render, refunded if it fails. */
  cost?: number;
  url?: string;
  poster?: string;
  seconds?: number;
  error?: string;
};

/** The Assets step: the voice and image of every scene, made before the render. */
export type AssetsState = {
  status: "idle" | "making" | "ready" | "failed";
  stage: string;
  progress: number;
  /** The run being made right now. */
  runId?: string;
  /** The last finished run; its scenes are what the canvas shows and the render uses. */
  doneRunId?: string;
  scriptRunId?: string;
  scenes: import("./assets").SceneAsset[];
  /** Scene ids being made by the current run (shown with a spinner). */
  making: string[];
  error?: string;
};

export type Project = {
  title: string;
  brief: Brief;
  scriptStatus: "idle" | "writing" | "ready";
  script: Script | null;
  character: Character;
  voice: Voice;
  exportSettings: ExportSettings;
};
