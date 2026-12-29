import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { cleanTopic } from "@/lib/pending-topic";

export async function proxy(request: NextRequest) {
  const offline = process.env.VIDLASH_OFFLINE === "1";
  const { pathname } = request.nextUrl;
  const signedInCookie = request.cookies.getAll().some(
    ({ name }) => /^sb-.+-auth-token(?:\.\d+)?$/.test(name),
  );

  if (pathname === "/" || pathname === "/billing" || pathname === "/billing/credits") {
    // Refresh signed-in sessions before server-rendering the account snapshot.
    if (!offline) return signedInCookie ? updateSession(request) : NextResponse.next();
    if (pathname !== "/") return NextResponse.next();
  }

  // Establish the offline identity once before concurrent library and balance requests.
  if (pathname === "/") {
    const response = NextResponse.next();
    // Browsers withhold the strict library cookie when arriving from another
    // site, such as the payment portal. Minting a new one then would replace
    // the visitor's library; the page's own requests carry the cookie instead.
    const crossSite = request.headers.get("sec-fetch-site") === "cross-site";
    if (!crossSite && !/^[a-f0-9]{64}$/.test(request.cookies.get("vidlash-library")?.value ?? "")) {
      response.cookies.set("vidlash-library", randomBytes(32).toString("hex"), {
        path: "/", maxAge: 30 * 86400, httpOnly: true, sameSite: "strict", secure: request.nextUrl.protocol === "https:",
      });
    }
    return response;
  }
  // The local build has no identity provider. Don't ask for credentials on
  // bookmarked sign-in links. Keep only the topic, never OAuth parameters.
  if (offline && !pathname.startsWith("/auth/")) {
    const home = new URL("/", request.url);
    const topic = cleanTopic(request.nextUrl.searchParams.get("topic"));
    if (topic) home.searchParams.set("topic", topic);
    return NextResponse.redirect(home, 303);
  }
  // update user's auth session
  return await updateSession(request);
}

export const config = {
  matcher: ["/", "/billing", "/billing/credits", "/account/:path*", "/login", "/signup", "/auth/:path*"],
};
