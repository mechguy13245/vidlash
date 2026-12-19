import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const site = new URL(process.env.NEXT_PUBLIC_SITE_URL || req.url);
  if (req.headers.get("sec-fetch-site") === "cross-site" || (origin && origin !== site.origin && origin !== req.nextUrl.origin)) {
    return new Response("Sign out from the account page.", { status: 403 });
  }
  const destination = new URL("/login", site);
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) destination.searchParams.set("message", "Signed out on this device. The server could not confirm the sign-out.");
  } catch {
    destination.searchParams.set("message", "Sign-out did not complete. Please try again.");
  }
  revalidatePath("/", "layout");
  return NextResponse.redirect(destination, {
    status: 303,
    headers: { "Cache-Control": "private, no-store" },
  });
}
