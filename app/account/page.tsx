import Brand from "@/components/brand";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getDatabase } from "@/lib/db";
import { isDatabaseConfigured } from "@/lib/db/connection";
import { profiles, type Profile } from "@/lib/db/schema";
import AccountForm from "./account-form";

export default async function Account() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) redirect("/login");
  const claims = data.claims;
  let profile: Profile | null = null;
  let databaseError = "";

  if (!isDatabaseConfigured()) {
    databaseError =
      "Database setup is incomplete. Replace the DATABASE_URL password placeholder in .env and run npm run db:migrate.";
  } else {
    try {
      const [result] = await getDatabase()
        .select()
        .from(profiles)
        .where(eq(profiles.id, claims.sub))
        .limit(1);
      profile = result ?? null;
    } catch {
      databaseError =
        "The profile database is unavailable. Check the database connection and apply the migrations.";
    }
  }

  return (
    <main className="page">
      <Link href="/" className="brand">
        <Brand />
      </Link>
      <h1>Your account</h1>
      {databaseError && (
        <p className="notice" role="status">
          {databaseError}
        </p>
      )}
      <AccountForm
        email={String(claims.email ?? "")}
        userId={claims.sub}
        profile={profile}
        databaseReady={!databaseError}
      />
    </main>
  );
}
