import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * The signed-in user who owns generation work. During `next dev` an anonymous
 * owner is allowed so the studio works before signing in; production always
 * requires a session because these routes spend money.
 */
export async function getOwnerId(): Promise<string | null> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    if (data.user) return data.user.id;
  } catch {
    // Supabase not reachable: fall through.
  }
  return process.env.NODE_ENV === "development" ? "dev-anonymous" : null;
}
