/** All prices are set on the server. A preview is included in the start price. */
export const USD_PER_CREDIT = 0.10;
export const IDEA_COST = 30;
/** A caption-style-only version reuses the narration and timing; frames are redrawn. */
export const STYLE_COST = 5;
export const EXPORT_COST = 20;
export const TEXT_EXPORT_COST = 1;
export const STARTING_CREDITS = IDEA_COST;

export const COST = {
  script: IDEA_COST,
  style: STYLE_COST,
  voice: 0,
  visuals: 0,
  render: 0,
  export: EXPORT_COST,
  textExport: TEXT_EXPORT_COST,
} as const;

export const RENDER_COST = COST.render;
export function assetsCost(voices: number, images: number) {
  return voices * COST.voice + images * COST.visuals;
}
export function videoCost(scenes: number) {
  return assetsCost(scenes, scenes) + RENDER_COST;
}
export function fullVideoCredits(scenes = 6) {
  return IDEA_COST + videoCost(scenes) + EXPORT_COST;
}
/** Credits to start a lesson job: a new idea or version, or a caption-style change. */
export function startCost(captionOnly?: boolean) {
  return captionOnly ? STYLE_COST : IDEA_COST;
}
export type ExportFile = "video.mp4" | "transcript.txt" | "captions.vtt";
export function exportCost(file: ExportFile) {
  return file === "video.mp4" ? EXPORT_COST : TEXT_EXPORT_COST;
}

export type CreditPlan = {
  id: string;
  name: string;
  priceUsd: number;
  credits: number;
  bonusPct: number;
  tag: string | null;
};

/** Keep existing monthly IDs valid for saved paid periods; one-time packs stay excluded. */
export const DEFAULT_PLANS: CreditPlan[] = [
  { id: "creator-monthly", name: "Starter", priceUsd: 99, credits: 990, bonusPct: 0, tag: null },
  { id: "pro-monthly", name: "Business", priceUsd: 499, credits: 4990, bonusPct: 0, tag: null },
  { id: "studio-monthly", name: "Enterprise", priceUsd: 999, credits: 9990, bonusPct: 0, tag: null },
];

export function formatCreditUSD(credits: number) {
  return "$" + (credits * USD_PER_CREDIT).toFixed(2);
}
