import { type NextRequest, NextResponse } from "next/server";
import { confirmEmail } from "@/lib/supabase/confirmation";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const home = process.env.NEXT_PUBLIC_SITE_URL || request.url;
  let confirmed = false;
  try {
    const { auth } = await createClient();
    confirmed = await confirmEmail(request.nextUrl.searchParams, auth);
  } catch {
    // A failed exchange must not put a code, token or provider error in logs.
  }
  return NextResponse.redirect(new URL(confirmed ? "/account" : "/error", home), {
    status: 303,
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}
