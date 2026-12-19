import "server-only";
import { createHash } from "node:crypto";
import { LessonError } from "@/lib/lessons/author";

const masters = "vidlash/masters";

/**
 * Signed uploads to Cloudinary (the scoped app key, never the root key).
 * `file` may be a remote URL (Cloudinary fetches it) or a data: URI.
 */
export async function uploadToCloudinary(
  file: string | Blob,
  opts: { folder: string; publicId: string; resourceType: "image" | "video"; authenticated?: boolean },
): Promise<string> {
  const live = process.env.VIDLASH_OFFLINE !== "1" && process.env.VIDLASH_MEDIA_LIVE === "1";
  const cloud = live ? process.env.CLOUDINARY_CLOUD_NAME : undefined;
  const key = live ? process.env.CLOUDINARY_API_KEY : undefined;
  const secret = live ? process.env.CLOUDINARY_API_SECRET : undefined;
  if (!cloud || !key || !secret) {
    if (!opts.authenticated && typeof file === "string") return file;
    throw new Error("Cloudinary is not configured, so the rendered video has nowhere to go.");
  }
  const params: Record<string, string> = {
    folder: opts.folder,
    overwrite: "true",
    public_id: opts.publicId,
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
  if (opts.authenticated) params.type = "authenticated";
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  const signature = createHash("sha1").update(toSign + secret).digest("hex");
  const body = new FormData();
  for (const [k, v] of Object.entries(params)) body.set(k, v);
  body.set("api_key", key);
  body.set("signature", signature);
  body.set("file", file);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/${opts.resourceType}/upload`, { method: "POST", body });
  if (!res.ok) throw new Error(`Cloudinary upload failed (${res.status})`);
  const json = (await res.json()) as {
    secure_url: string;
    type: string;
    resource_type: string;
    format: string;
    public_id: string;
  };
  if (opts.authenticated) {
    if (
      json.type !== "authenticated" || json.resource_type !== "video" || json.format !== "mp4" ||
      json.public_id !== `${opts.folder}/${opts.publicId}`
    ) throw new Error("Could not verify private video storage.");
    return json.public_id;
  }
  return json.secure_url;
}

/** Authenticated delivery protects the original and all its transformations. */
export async function storeVideoMaster(file: Blob, runId: string) {
  await uploadToCloudinary(file, { folder: masters, publicId: runId, resourceType: "video", authenticated: true });
}

// Sign only a server-selected asset and transformation. The signed URL is a
// credential and must never appear in run records, response headers or errors.
export async function readStudioVideo(runId: string, playback: Request | null): Promise<Response> {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (
    process.env.VIDLASH_OFFLINE === "1" || process.env.VIDLASH_MEDIA_LIVE !== "1" ||
    !cloud || !secret || !/^[a-f0-9-]{36}$/i.test(runId)
  ) throw new LessonError("Video storage is unavailable.", 503);
  const transform = playback
    ? "c_scale,w_360,q_50/l_text:Arial_14_bold:VidLash,co_white,b_rgb:10223b/fl_layer_apply,g_north_east,x_10,y_8/"
    : "";
  const path = `${transform}${masters}/${runId}.mp4`;
  const signature = createHash("sha1").update(path + secret).digest("base64url").slice(0, 8);
  const url = `https://res.cloudinary.com/${cloud}/video/authenticated/s--${signature}--/${path}`;
  const range = playback?.headers.get("range");
  if (range && !/^bytes=(?:\d+-\d*|-\d+)$/.test(range)) return new Response(null, { status: 416 });
  const upstream = await fetch(url, {
    method: playback?.method === "HEAD" ? "HEAD" : "GET",
    headers: range ? { Range: range } : {},
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(90_000),
  }).catch(() => null);
  if (
    !upstream || (upstream.status !== 200 && !(range && upstream.status === 206)) ||
    upstream.headers.get("content-type")?.split(";")[0] !== "video/mp4" ||
    upstream.headers.get("content-length") === "0" ||
    (!upstream.body && playback?.method !== "HEAD")
  ) {
    await upstream?.body?.cancel();
    if (range && upstream?.status === 416) return new Response(null, { status: 416 });
    if (upstream?.status === 404) throw new LessonError("Video no longer available.", 404);
    throw new LessonError("Could not retrieve video. Try again shortly.", 503);
  }
  const headers = new Headers({
    "Content-Type": "video/mp4",
    "Cache-Control": "private, no-store",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": playback ? "bytes" : "none",
  });
  if (!playback) headers.set("Content-Disposition", 'attachment; filename="vidlash.mp4"');
  const length = upstream.headers.get("content-length");
  if (length) headers.set("Content-Length", length);
  const contentRange = upstream.headers.get("content-range");
  if (range && contentRange) headers.set("Content-Range", contentRange);
  return new Response(upstream.body, { status: upstream.status, headers });
}
