import { createClient } from "@/lib/supabase/server";
import { clearLibrarySession } from "@/lib/server/visitor";
import { revalidatePath } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const site = new URL(process.env.NEXT_PUBLIC_SITE_URL || req.url);
  if (req.headers.get("sec-fetch-site") === "cross-site" || (origin && origin !== site.origin && origin !== req.nextUrl.origin)) {
    return new Response("Sign out from the account page.", { status: 403 });
  }

  await clearLibrarySession();
  let failed = false;
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    failed = Boolean(error);
  } catch {
    failed = true;
  }
  revalidatePath("/", "layout");
  const destination = new URL("/login", req.url);
  if (failed) destination.searchParams.set("message", "signout");
  return NextResponse.redirect(destination, {
    status: 303,
    headers: { "Cache-Control": "private, no-store" },
  });
}
