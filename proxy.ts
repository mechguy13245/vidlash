import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { cleanTopic } from "@/lib/pending-topic";

export async function proxy(request: NextRequest) {
  // Establish the offline identity once before concurrent library and balance requests.
  if (request.nextUrl.pathname === "/" || request.nextUrl.pathname === "/studio") {
    const response = NextResponse.next();
    if (process.env.VIDLASH_OFFLINE === "1" && !/^[a-f0-9]{64}$/.test(request.cookies.get("vidlash-library")?.value ?? "")) {
      response.cookies.set("vidlash-library", randomBytes(32).toString("hex"), {
        path: "/", maxAge: 30 * 86400, httpOnly: true, sameSite: "strict", secure: request.nextUrl.protocol === "https:",
      });
    }
    return response;
  }
  // The local build has no identity provider. Don't ask for credentials on
  // bookmarked sign-in links. Keep only the topic, never OAuth parameters.
  if (process.env.VIDLASH_OFFLINE === "1" && !request.nextUrl.pathname.startsWith("/auth/")) {
    const home = new URL("/", request.url);
    const topic = cleanTopic(request.nextUrl.searchParams.get("topic"));
    if (topic) home.searchParams.set("topic", topic);
    return NextResponse.redirect(home, 303);
  }
  // update user's auth session
  return await updateSession(request);
}

// The browser-only studio does not require an authentication session.
export const config = {
  matcher: ["/", "/studio", "/account/:path*", "/login", "/signup", "/auth/:path*"],
};
