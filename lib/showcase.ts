/**
 * Example Shorts from the team's own YouTube channels, hosted on Cloudinary
 * (cloud "acwduyhx", folder vidlash/showcase). These were not made with
 * VidLash, so they're labelled as format examples, not product output.
 */
const BASE = "https://res.cloudinary.com/acwduyhx/video/upload";

export const SHOWCASE = [
  { id: "5S0woo3yfyg", topic: "Kubernetes vs Docker", detail: "explained simply · story mode · 67 seconds" },
  { id: "ZsBBxUzUOG0", topic: "Docker vs Kubernetes", detail: "what's actually the difference · fast tech" },
  { id: "YbbX9Cf_tx0", topic: "one tiny code mistake", detail: "that destroyed $460 million in 45 minutes · story" },
  { id: "MIMeRFku8RA", topic: "how to negotiate in English", detail: "a first-class upgrade, one sentence at a time" },
  { id: "6fNRT8J063A", topic: "everyday English", detail: "taught by a 3D cartoon teacher · 20 seconds" },
  { id: "uSZt-kEO3a0", topic: "English you'll use every day", detail: "a presenter, one phrase at a time · 40 seconds" },
  { id: "e6hZ4KmvZt4", topic: "speaking English naturally", detail: "say it like a native · 33 seconds" },
  { id: "nr_T6HCr4oM", topic: "why baby kangaroos never leave the pouch", detail: "nature · 49 seconds" },
] as const;

export type ShowcaseId = (typeof SHOWCASE)[number]["id"];

/** A still frame from the video, cropped to the given size around the subject. */
export function poster(id: ShowcaseId, w: number, h: number, second = 3) {
  return `${BASE}/so_${second},w_${w},h_${h},c_fill,g_auto,q_auto,f_jpg/vidlash/showcase/${id}.jpg`;
}

/** A trimmed section of the video (with audio), sized for inline playback. */
export function clip(id: ShowcaseId, w: number, from = 0, seconds = 8) {
  return `${BASE}/so_${from},eo_${from + seconds},w_${w},q_auto,vc_auto/vidlash/showcase/${id}.mp4`;
}
