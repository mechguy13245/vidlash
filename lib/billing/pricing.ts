/**
 * Credit pricing (decided 2026-12-06, docs/build-plan.md §10). Shared by the
 * server (charging) and the client (labels), so the two can never disagree.
 *
 * 1 credit sells for $0.10. Each step is priced at about 2× its provider
 * cost, so gross margin stays at or above 50% after failed-job refunds and
 * pack bonuses. Estimated provider cost per step:
 * - script: ~$0.50–0.60 (Opus writer + critic, Sonnet research, hooks,
 *   judging and storyboard, ~5 web searches)
 * - voice: ~$0.015 per scene (ElevenLabs v3, ~150 characters)
 * - visuals: ~$0.04 per scene (fal nano-banana, one image)
 * - render: ~$0.02 (Remotion in Vercel Sandbox, Cloudinary storage)
 * A 60 s video (6 scenes) costs us ~$1.00 and sells for 25 credits ($2.50).
 */
export const USD_PER_CREDIT = 0.1;

export const COST = {
  script: 12,
  voice: 1,
  visuals: 1,
  render: 1,
} as const;

/** Free credits on sign-up: enough for two 60 s videos. */
export const STARTING_CREDITS = 50;

/** Credits for assets: a voice per scene and an image per scene that needs one. */
export function assetsCost(voices: number, images: number) {
  return voices * COST.voice + images * COST.visuals;
}

/** Credits to render the final MP4 from ready assets. */
export const RENDER_COST = COST.render;

/** Credits for a whole video after the script: every scene's assets plus the render. */
export function videoCost(scenes: number) {
  return assetsCost(scenes, scenes) + RENDER_COST;
}

/** Credits for a typical video of this many scenes, script included. */
export function fullVideoCredits(scenes: number) {
  return COST.script + videoCost(scenes);
}

export type CreditPlan = {
  id: string;
  name: string;
  priceUsd: number;
  credits: number;
  bonusPct: number;
  tag: string | null;
};

/**
 * Prepaid credit packs. The database (`credit_plans`) is the source of truth;
 * these are its seed values and the fallback when no database is configured.
 * Checkout is not live yet (the crypto provider is still to be chosen).
 */
export const DEFAULT_PLANS: CreditPlan[] = [
  { id: "starter", name: "Starter", priceUsd: 1000, credits: 10_000, bonusPct: 0, tag: null },
  { id: "growth", name: "Growth", priceUsd: 5000, credits: 52_500, bonusPct: 5, tag: "Most popular" },
  { id: "scale", name: "Scale", priceUsd: 10_000, credits: 110_000, bonusPct: 10, tag: "Best value" },
];
