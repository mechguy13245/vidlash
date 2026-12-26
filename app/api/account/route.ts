import { eq } from "drizzle-orm";
import { getDatabase } from "@/lib/db";
import { isDatabaseConfigured } from "@/lib/db/connection";
import { profiles } from "@/lib/db/schema";
import { createClient } from "@/lib/supabase/server";

const reply = (body: unknown, status = 200) => Response.json(body, {
  status, headers: { "Cache-Control": "private, no-store" },
});

export async function GET(request: Request) {
  if (process.env.VIDLASH_OFFLINE === "1") return reply({ email: null });
  try {
    const { data, error } = await (await createClient()).auth.getClaims();
    if (error && error.name !== "AuthSessionMissingError") return reply({ error: "Couldn’t load your account." }, 503);
    const owner = data?.claims?.sub;
    if (!owner) return reply({ email: null });
    const email = typeof data.claims.email === "string" ? data.claims.email : "";
    if (new URL(request.url).searchParams.get("profile") !== "1") return reply({ email });
    const ready = isDatabaseConfigured();
    const result = ready ? await getDatabase().select().from(profiles).where(eq(profiles.id, owner)).limit(1) : [];
    return reply({ email, userId: owner, databaseReady: ready, profile: result[0] ?? null });
  } catch { return reply({ error: "Couldn’t load your account." }, 503); }
}
