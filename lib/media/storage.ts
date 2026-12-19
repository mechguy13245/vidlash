import "server-only";
import { createHash } from "node:crypto";

/**
 * Signed uploads to Cloudinary (the scoped app key, never the root key).
 * `file` may be a remote URL (Cloudinary fetches it) or a data: URI.
 */
export async function uploadToCloudinary(
  file: string | Blob,
  opts: { folder: string; publicId: string; resourceType: "image" | "video" },
): Promise<string> {
  const live = process.env.VIDLASH_OFFLINE !== "1" && process.env.VIDLASH_MEDIA_LIVE === "1";
  const cloud = live ? process.env.CLOUDINARY_CLOUD_NAME : undefined;
  const key = live ? process.env.CLOUDINARY_API_KEY : undefined;
  const secret = live ? process.env.CLOUDINARY_API_SECRET : undefined;
  if (!cloud || !key || !secret) {
    if (typeof file === "string") return file;
    throw new Error("Cloudinary is not configured, so the rendered video has nowhere to go.");
  }
  const params: Record<string, string> = {
    folder: opts.folder,
    overwrite: "true",
    public_id: opts.publicId,
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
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
  const json = (await res.json()) as { secure_url: string };
  return json.secure_url;
}
