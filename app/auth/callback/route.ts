import { type NextRequest, NextResponse } from "next/server";
import { callbackDestination } from "@/lib/supabase/redirect";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const home = new URL("/", process.env.NEXT_PUBLIC_SITE_URL || request.url);
  const code = query.get("code");
  let destination = new URL("/login", home);
  destination.searchParams.set("message", "Google sign-in did not complete. Please try again.");
  if (code && query.getAll("code").length === 1 && !query.has("error") && !query.has("error_code")) {
    try {
      const supabase = await createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) destination = callbackDestination(query.get("next"), home);
    } catch {
      // Keep callback values and provider errors out of logs and redirect URLs.
    }
  }
  destination.hash = "#";
  return NextResponse.redirect(destination, {
    status: 303,
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}
