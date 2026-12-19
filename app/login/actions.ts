"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function credentials(form: FormData, page: "/login" | "/signup") {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password) {
    redirect(`${page}?message=invalid`);
  }
  return { email, password };
}

export async function login(form: FormData) {
  const data = credentials(form, "/login");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(data);
  if (error)
    redirect("/login?message=signin");
  revalidatePath("/", "layout");
  redirect("/");
}

export async function signup(form: FormData) {
  const data = credentials(form, "/signup");
  if (data.password.length < 8)
    redirect("/signup?message=password");
  const supabase = await createClient();
  const { data: result, error } = await supabase.auth.signUp({
    ...data,
    options: {
      emailRedirectTo: new URL(
        "/auth/confirm",
        process.env.NEXT_PUBLIC_SITE_URL!,
      ).toString(),
    },
  });
  if (error)
    redirect("/signup?message=signup");
  if (!result.session)
    redirect("/login?message=confirm");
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
    redirect("/login?message=google");
  redirect(data.url);
}
