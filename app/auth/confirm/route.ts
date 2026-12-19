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
    // Callback values and provider errors can contain credentials.
  }
  const destination = new URL(confirmed ? "/account" : "/error", home);
  destination.hash = "#";
  return NextResponse.redirect(destination, {
    status: 303,
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}
