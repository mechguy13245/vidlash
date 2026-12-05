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
};

export type Script = {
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

export type Project = {
  title: string;
  brief: Brief;
  scriptStatus: "idle" | "writing" | "ready";
  script: Script | null;
  character: Character;
  voice: Voice;
  exportSettings: ExportSettings;
};
