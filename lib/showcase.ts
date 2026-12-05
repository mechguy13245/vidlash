/**
 * Example Shorts from the team's own YouTube channels, hosted on Cloudinary
 * (cloud "acwduyhx", folder vidlash/showcase). These were not made with
 * VidLash, so they're labelled as format examples, not product output.
 *
 * Not used on purpose: ZsBBxUzUOG0 and YbbX9Cf_tx0 feature a copyrighted
 * TV character (see PID §6).
 */
const BASE = "https://res.cloudinary.com/acwduyhx/video/upload";

export type ShowcaseId =
  | "5S0woo3yfyg"
  | "6fNRT8J063A"
  | "MIMeRFku8RA"
  | "nr_T6HCr4oM"
  | "uSZt-kEO3a0"
  | "e6hZ4KmvZt4";

/** A still frame from the video, cropped to the given size around the subject. */
export function poster(id: ShowcaseId, w: number, h: number, second = 3) {
  return `${BASE}/so_${second},w_${w},h_${h},c_fill,g_auto,q_auto,f_jpg/vidlash/showcase/${id}.jpg`;
}

/** A short, muted-friendly loop of the video, sized for inline playback. */
export function clip(id: ShowcaseId, w: number, from = 0, seconds = 8) {
  return `${BASE}/so_${from},eo_${from + seconds},w_${w},q_auto,vc_auto/vidlash/showcase/${id}.mp4`;
}
