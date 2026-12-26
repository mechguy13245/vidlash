import "server-only";
import { z } from "zod";
import { socialPlatforms } from "./types";
import { videoId } from "./security";

export const oauthRequest = z.object({ platform: z.enum(socialPlatforms), lesson: videoId.optional() }).strict();
export const oauthState = oauthRequest.extend({ owner: videoId, nonce: z.string(), expires: z.number() });
export const oauthCookie = "vidlash-social-oauth";
export const oauthCookieOptions = { path: "/api/social/callback", httpOnly: true, sameSite: "lax", secure: true } as const;
