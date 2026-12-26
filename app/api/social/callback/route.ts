import { NextResponse, type NextRequest } from "next/server";
import { publicOrigin } from "@/lib/public-origin";
import { getOwnerId } from "@/lib/server/auth";
import { exchangeAccounts } from "@/lib/social/meta";
import { oauthCookie, oauthCookieOptions, oauthState } from "@/lib/social/oauth";
import { unseal } from "@/lib/social/security";
import { saveConnections } from "@/lib/social/store";

export async function GET(request: NextRequest) {
  const destination = new URL("/", publicOrigin);
  let status = "error";
  const owner = await getOwnerId();
  const query = request.nextUrl.searchParams;
  try {
    const cookie = request.cookies.get(oauthCookie)?.value;
    if (!owner || !cookie) throw new Error();
    const state = oauthState.parse(JSON.parse(unseal(cookie, "social-oauth")));
    if (state.owner !== owner || state.expires <= Date.now() ||
        state.platform !== query.get("platform") || state.nonce !== query.get("state")) throw new Error();
    if (state.lesson) destination.hash = "watch/" + state.lesson;
    const code = query.get("code");
    if (!code || query.has("error")) status = "cancelled";
    else {
      const accounts = await exchangeAccounts(state.platform, code);
      if (accounts.length) {
        await saveConnections(owner, state.platform, accounts);
        status = "connected";
      } else status = "no-pages";
    }
  } catch {}
  destination.searchParams.set("social", status);
  const response = NextResponse.redirect(destination, { status: 303, headers: {
    "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer",
  } });
  response.cookies.set(oauthCookie, "", { ...oauthCookieOptions, maxAge: 0 });
  return response;
}
