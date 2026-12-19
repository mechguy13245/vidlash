import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Google (OAuth) sign-in returns here with a one-time code.
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const home = new URL("/", process.env.NEXT_PUBLIC_SITE_URL || request.url);
  const next = searchParams.get("next") ?? "/";
  // Check the browser-normalized origin, including backslash and whitespace normalization.
  const target = next.startsWith("/") && URL.canParse(next, home) ? new URL(next, home) : home;
  const safeNext = target.origin === home.origin && !target.username && !target.password ? target : home;

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(safeNext);
  }
  return NextResponse.redirect(new URL("/login?message=cancelled", home));
}
