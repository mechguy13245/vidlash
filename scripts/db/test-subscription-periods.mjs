// Uses only an in-memory PostgreSQL database. Install @electric-sql/pglite in
// a temporary prefix and point NODE_PATH at that prefix’s node_modules folder.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const { PGlite } = createRequire(import.meta.url)("@electric-sql/pglite");
const db = new PGlite();
try {
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE vidlash_app;
    CREATE SCHEMA vidlash;
    GRANT USAGE ON SCHEMA vidlash TO vidlash_app;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE SQL AS $$SELECT null::uuid$$;
    CREATE TABLE public.pipeline_runs(id uuid PRIMARY KEY);`);
  await db.exec(await readFile("drizzle/0003_credits.sql", "utf8"));
  const periods = await readFile("scripts/db/subscription-periods.sql", "utf8");
  await db.exec(periods);
  await db.exec(periods);
  const catalog = (await db.query(`
    SELECT id, name, price_usd_cents, credits FROM public.credit_plans
    WHERE active ORDER BY sort_order`)).rows;
  assert.deepEqual(catalog, [
    { id: "creator-monthly", name: "Starter", price_usd_cents: 9900, credits: 990 },
    { id: "pro-monthly", name: "Business", price_usd_cents: 49900, credits: 4990 },
    { id: "studio-monthly", name: "Enterprise", price_usd_cents: 99900, credits: 9990 },
  ]);
  const user = randomUUID();
  const day = 86400_000;
  const now = Date.now();
  const record = (id, amount, month = 0) => db.query(
    "SELECT vidlash.record_paid_month($1,$2,$3,$4,$5,$6,$7,$8) AS purchase",
    [user, "creator-monthly", "test", id, amount, "USD",
      new Date(now + day * (30 * month - 1)).toISOString(),
      new Date(now + day * (30 * month + 29)).toISOString()],
  );
  const total = async () => (await db.query("SELECT sum(delta) AS total FROM credit_ledger")).rows[0].total;
  const active = async () => (await db.query(`
    SELECT plan_id, starts_at, ends_at FROM vidlash.subscription_periods
    WHERE user_id = $1 AND revoked_at IS NULL AND starts_at <= now() AND now() < ends_at`, [user])).rows;
  const first = (await record("first", 9900)).rows[0].purchase;
  await db.exec(periods);
  assert.equal((await record("first", 9900)).rows[0].purchase, first);
  await assert.rejects(record("second", 9900), /Overlapping/);
  await assert.rejects(record("old-price", 2500), /incorrectly priced/);
  await assert.rejects(record("wrong", 9800), /incorrectly priced/);
  await assert.rejects(record("stale", 9900, -1), /inactive/);
  await assert.rejects(record("future", 9900, 1), /inactive/);
  assert.equal(await total(), 990, "catalog updates preserve purchased credits");
  await db.exec("SET ROLE vidlash_app");
  assert.equal((await active()).length, 1);
  await assert.rejects(record("spoof", 9900), /permission denied/);
  await assert.rejects(db.query("SELECT provider FROM vidlash.subscription_periods"), /permission denied/);
  await db.exec(`
    RESET ROLE;
    UPDATE vidlash.subscription_periods
      SET starts_at = starts_at - interval '30 days', ends_at = ends_at - interval '30 days';`);
  assert.equal((await active()).length, 0);
  await record("renewal", 9900);
  assert.equal((await active()).length, 1);
  assert.equal(await total(), 1980);
  await db.exec("UPDATE vidlash.subscription_periods SET revoked_at = now()");
  assert.equal((await active()).length, 0);
  console.log("PASS repeated migration, pricing, duplicate, expired, future, overlapping, revoked and renewed invoices, restricted app role");
} finally {
  await db.close();
}
