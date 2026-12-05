import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  // update user's auth session
  return await updateSession(request);
}

// The browser-only studio does not require an authentication session.
export const config = {
  matcher: ["/account/:path*", "/login", "/signup", "/auth/:path*"],
};
