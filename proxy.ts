import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { cleanTopic } from "@/lib/pending-topic";

export async function proxy(request: NextRequest) {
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
  matcher: ["/account/:path*", "/login", "/signup", "/auth/:path*"],
};
