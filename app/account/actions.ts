"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDatabase } from "@/lib/db";
import { isDatabaseConfigured } from "@/lib/db/connection";
import { profiles } from "@/lib/db/schema";
import { createClient } from "@/lib/supabase/server";

async function currentUserId() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return data.claims.sub;
}

export async function updateProfile(form: FormData) {
  const id = await currentUserId();
  if (!id) return { error: "Sign in before updating your profile." };
  if (!isDatabaseConfigured())
    return {
      error:
        "Database setup is incomplete. Configure DATABASE_URL and apply the migrations.",
    };

  const fullName = String(form.get("fullName") ?? "").trim();
  const username = String(form.get("username") ?? "").trim();
  const website = String(form.get("website") ?? "").trim();
  const avatarUrl = String(form.get("avatarUrl") ?? "").trim();
  if (fullName.length > 120)
    return { error: "Use a name of 120 characters or fewer." };
  if (username && !/^[a-zA-Z0-9_]{3,40}$/.test(username)) {
    return {
      error: "Use 3–40 letters, numbers, or underscores for your username.",
    };
  }
  if (website) {
    try {
      const url = new URL(website);
      if (!["https:", "http:"].includes(url.protocol))
        throw new Error("Invalid URL");
    } catch {
      return { error: "Enter a valid http or https website URL." };
    }
  }
  if (avatarUrl && !avatarUrl.startsWith(id + "/")) {
    return { error: "Select an avatar uploaded to your own account." };
  }

  try {
    const values = {
      id,
      fullName: fullName || null,
      username: username || null,
      website: website || null,
      avatarUrl: avatarUrl || null,
      updatedAt: new Date().toISOString(),
    };
    // The user ID always comes from verified auth claims, never form input.
    await getDatabase()
      .insert(profiles)
      .values(values)
      .onConflictDoUpdate({
        target: profiles.id,
        set: values,
        setWhere: eq(profiles.id, id),
      });
    revalidatePath("/account");
    return { success: "Profile saved." };
  } catch {
    return {
      error:
        "Unable to save your profile. Check your username, database connection, and migrations.",
    };
  }
}
