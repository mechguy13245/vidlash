"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function credentials(form: FormData, page: "/login" | "/signup") {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password) {
    redirect(`${page}?message=Enter+a+valid+email+and+password.`);
  }
  return { email, password };
}

export async function login(form: FormData) {
  const data = credentials(form, "/login");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(data);
  if (error)
    redirect(
      "/login?message=Unable+to+sign+in.+Check+your+credentials+and+confirm+your+email.",
    );
  revalidatePath("/", "layout");
  redirect("/");
}

export async function signup(form: FormData) {
  const data = credentials(form, "/signup");
  if (data.password.length < 8)
    redirect("/signup?message=Use+a+password+with+at+least+8+characters.");
  if (form.get("terms") !== "on")
    redirect("/signup?message=Please+accept+the+Terms+and+Privacy+Policy.");
  const fullName = [form.get("firstName"), form.get("lastName")]
    .map((v) => String(v ?? "").trim())
    .filter(Boolean)
    .join(" ")
    .slice(0, 120);
  const supabase = await createClient();
  const { data: result, error } = await supabase.auth.signUp({
    ...data,
    options: {
      // Read by the handle_new_user trigger to fill profiles.full_name.
      data: fullName ? { full_name: fullName } : undefined,
      emailRedirectTo: new URL(
        "/auth/confirm",
        process.env.NEXT_PUBLIC_SITE_URL!,
      ).toString(),
    },
  });
  if (error)
    redirect(
      "/signup?message=Unable+to+create+an+account.+Check+your+details+and+try+again.",
    );
  if (!result.session)
    redirect("/login?message=Check+your+email+to+confirm+your+account.");
  revalidatePath("/", "layout");
  redirect("/");
}

export async function signInWithGoogle() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: new URL(
        "/auth/callback",
        process.env.NEXT_PUBLIC_SITE_URL!,
      ).toString(),
    },
  });
  if (error || !data.url)
    redirect("/login?message=Google+sign-in+is+unavailable.+Try+again+later.");
  redirect(data.url);
}
