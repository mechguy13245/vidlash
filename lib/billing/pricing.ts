/** All prices are set on the server. A preview is included in the start price. */
export const USD_PER_CREDIT = 0.10;
export const IDEA_COST = 30;
export const EXPORT_COST = 20;
export const TEXT_EXPORT_COST = 1;
export const STARTING_CREDITS = IDEA_COST;

export const COST = {
  script: IDEA_COST,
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

/** New IDs deliberately exclude legacy one-time packs from paid export access. */
export const DEFAULT_PLANS: CreditPlan[] = [
  { id: "creator-monthly", name: "Creator", priceUsd: 25, credits: 250, bonusPct: 0, tag: null },
  { id: "pro-monthly", name: "Pro", priceUsd: 75, credits: 750, bonusPct: 0, tag: null },
  { id: "studio-monthly", name: "Studio", priceUsd: 200, credits: 2000, bonusPct: 0, tag: null },
];

export function formatCreditUSD(credits: number) {
  return "$" + (credits * USD_PER_CREDIT).toFixed(2);
}
