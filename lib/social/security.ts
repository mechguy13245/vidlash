import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { z } from "zod";

export function socialKey() {
  const value = process.env.VIDLASH_SOCIAL_SECRET;
  return value && /^[a-f0-9]{64}$/i.test(value) ? Buffer.from(value, "hex") : undefined;
}

export function seal(value: string, purpose: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", socialKey()!, iv);
  cipher.setAAD(Buffer.from(purpose));
  return Buffer.concat([iv, cipher.update(value, "utf8"), cipher.final(), cipher.getAuthTag()]).toString("base64url");
}

export function unseal(value: string, purpose: string) {
  const data = Buffer.from(value, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", socialKey()!, data.subarray(0, 12));
  decipher.setAAD(Buffer.from(purpose));
  decipher.setAuthTag(data.subarray(-16));
  return Buffer.concat([decipher.update(data.subarray(12, -16)), decipher.final()]).toString("utf8");
}

export const videoId = z.string().uuid();
export const metaId = z.string().regex(/^\d{1,40}$/);

const mediaAccess = z.object({ owner: videoId, id: videoId, expires: z.number() });

export function mediaTicket(owner: string, id: string) {
  return seal(JSON.stringify({ owner, id, expires: Date.now() + 10 * 60_000 }), "reel-media");
}

export function readMediaTicket(ticket: string) {
  if (!/^[\w-]{1,300}$/.test(ticket)) return;
  try {
    const value = mediaAccess.parse(JSON.parse(unseal(ticket, "reel-media")));
    if (value.expires > Date.now()) return value;
  } catch {}
}
