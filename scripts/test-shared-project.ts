import assert from "node:assert/strict";
import { confirmEmail } from "../lib/supabase/confirmation";
import { getDatabaseUrl } from "../lib/db/connection";
import { migrationUrl } from "./db/migration-url";

export async function checkSharedProject() {
  const calls: string[] = [];
  const auth = {
    async verifyOtp(input: { type: string; token_hash: string }) {
      calls.push(input.type + ":" + input.token_hash);
      return { error: null };
    },
    async exchangeCodeForSession(code: string) {
      calls.push(code);
      return { error: code === "expired" ? new Error() : null };
    },
  } as unknown as Parameters<typeof confirmEmail>[1];
  const check = (text: string) => confirmEmail(new URLSearchParams(text), auth);
  assert(await check("type=email&token_hash=legacy"));
  assert(await check("code=pkce"));
  assert(!(await check("code=expired")));
  for (const query of [
    "code=one&token_hash=two&type=email",
    "type=unknown&token_hash=bad",
    "token_hash=missing",
    "code=one&code=two",
    "error=denied&code=one",
    "type=email&token_hash=a&token_hash=b",
    "",
  ])
    assert(!(await check(query)), query);
  assert.deepEqual(calls, ["email:legacy", "pkce", "expired"]);

  const original = process.env;
  try {
    const owner = "postgres://postgres.demo@example.pooler.supabase.com:5432/postgres";
    const limited = owner.replace("postgres.demo", "vidlash_app.demo");
    process.env = {
      ...original,
      VIDLASH_OFFLINE: "0",
      DATABASE_URL: owner,
      VIDLASH_MIGRATION_DATABASE_URL: owner,
    };
    assert.throws(getDatabaseUrl, /restricted/);
    process.env.DATABASE_URL = limited;
    assert.equal(getDatabaseUrl(), limited);
    assert.equal(migrationUrl(), owner);
    for (const value of [
      owner.replace(".demo", ".other"),
      owner.replace("example.", "elsewhere."),
      limited,
    ]) {
      process.env.VIDLASH_MIGRATION_DATABASE_URL = value;
      assert.throws(migrationUrl, /does not match/);
    }
    process.env.VIDLASH_OFFLINE = "1";
    assert.throws(migrationUrl, /offline/);
  } finally {
    process.env = original;
  }
  console.log("PASS scoped runtime, migration target checks and both email confirmation flows");
}
