import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getOwnerId } from "@/lib/server/auth";
import { fail, parseBody } from "@/lib/server/http";
import { authorizeUrl, SocialError } from "@/lib/social/meta";
import { oauthCookie, oauthCookieOptions, oauthRequest } from "@/lib/social/oauth";
import { seal } from "@/lib/social/security";

export async function POST(request: Request) {
  const owner = await getOwnerId();
  if (!owner) return fail(401, "Sign in first.");
  const parsed = await parseBody(request, oauthRequest);
  if (parsed.error) return parsed.error;
  try {
    const nonce = randomBytes(24).toString("base64url");
    const url = authorizeUrl(parsed.data.platform, nonce);
    const response = NextResponse.json({ url: url.toString() }, { headers: { "Cache-Control": "private, no-store" } });
    response.cookies.set(oauthCookie, seal(JSON.stringify({
      ...parsed.data, owner, nonce, expires: Date.now() + 15 * 60_000,
    }), "social-oauth"), { ...oauthCookieOptions, maxAge: 900 });
    return response;
  } catch (error) {
    return error instanceof SocialError ? fail(error.status, error.message) : fail(503, "This connection is unavailable.");
  }
}
