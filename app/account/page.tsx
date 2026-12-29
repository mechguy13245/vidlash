import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { loadUserAccount } from "@/lib/server/account-snapshot";
import { createClient } from "@/lib/supabase/server";
import { getDatabase } from "@/lib/db";
import { isDatabaseConfigured } from "@/lib/db/connection";
import { profiles, type Profile } from "@/lib/db/schema";
import AccountForm from "./account-form";
import AccountOverview from "./account-overview";

export const metadata: Metadata = { title: "Account" };

export default async function Account() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) redirect("/login");
  const claims = data.claims;
  const snapshot = loadUserAccount(claims.sub, typeof claims.email === "string" ? claims.email : null).catch(() => "unavailable" as const);
  let profile: Profile | null = null;
  let databaseError = "";

  if (!isDatabaseConfigured()) {
    databaseError =
      "Profile editing is temporarily unavailable.";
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
        "Couldn’t load your profile. Refresh to try again.";
    }
  }

  return (
    <AccountOverview initialUser={await snapshot}>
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
    </AccountOverview>
  );
}
