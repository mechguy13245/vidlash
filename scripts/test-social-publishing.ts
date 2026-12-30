import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { exportCost } from "../lib/billing/pricing";
import { connectionToken, disconnect, markSubmitted, publications, refundPreparation, reservePublication, saveConnections, saveRemotePost } from "../lib/social/store";
import { authorizeUrl, exchangeAccounts, prepareReel, reelLink, submitReel } from "../lib/social/meta";
import { mediaTicket, readMediaTicket, seal, unseal } from "../lib/social/security";

const { PGlite } = createRequire(import.meta.url)("@electric-sql/pglite");
const pg = new PGlite();
const dialect = new PgDialect();
const owner = randomUUID();
const other = randomUUID();
const lesson = randomUUID();
const cost = exportCost("video.mp4");
process.env.VIDLASH_SOCIAL_SECRET = "ab".repeat(32);

function executor(client: typeof pg) {
  return {
    async execute(statement: SQL) {
      const query = dialect.sqlToQuery(statement);
      return (await client.query(query.sql, query.params)).rows;
    },
  };
}
async function balance() {
  return Number((await pg.query("select coalesce(sum(delta),0) as balance from public.credit_ledger where user_id=$1", [owner])).rows[0].balance);
}

async function testInstagramPublishing() {
  Object.assign(process.env, {
    DATABASE_URL: "postgres://fixture@localhost/never-used",
    VIDLASH_INSTAGRAM_APP_ID: "111",
    VIDLASH_INSTAGRAM_APP_SECRET: "fixture-secret",
    VIDLASH_META_GRAPH_VERSION: "v27.0",
  });
  delete process.env.VIDLASH_OFFLINE;
  delete process.env.VIDLASH_INSTAGRAM_CONFIG_ID;
  assert.throws(() => authorizeUrl("instagram", "fixture-state"), /isn’t available/);
  process.env.VIDLASH_INSTAGRAM_CONFIG_ID = "222";
  const authorization = authorizeUrl("instagram", "fixture-state");
  assert.equal(authorization.hostname, "www.facebook.com");
  assert.equal(authorization.searchParams.get("config_id"), "222");
  assert.equal(authorization.searchParams.get("state"), "fixture-state");
  assert.equal(authorization.searchParams.has("scope"), false);
  const fetchOriginal = globalThis.fetch;
  const calls = [
    ["/oauth/access_token", { access_token: "fixture-token" }],
    ["/me/assigned_instagram_accounts", { data: [{ id: "100", username: "first" }],
      paging: { next: "https://example.invalid/ignore-this-url", cursors: { after: "fixture-cursor" } } }],
    ["/me/assigned_instagram_accounts", { data: [{ id: "101", username: "second" }] }],
    ["/101/media", { id: "300" }],
    ["/300", { status_code: "FINISHED" }],
    ["/101/media_publish", { id: "400" }],
    ["/400", { permalink: "https://www.instagram.com/reel/fixture/" }],
  ] as const;
  let index = 0;
  globalThis.fetch = async (input, init) => {
    assert.ok(input instanceof URL);
    const position = index++;
    const [path, data] = calls[position];
    assert.equal(input.origin, "https://graph.facebook.com");
    assert.equal(input.pathname, "/v27.0" + path);
    if (position === 0) {
      assert.equal(input.searchParams.get("redirect_uri"), authorization.searchParams.get("redirect_uri"));
      assert.equal(input.searchParams.get("code"), "fixture-code");
    } else assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer fixture-token");
    if (position === 2) assert.equal(input.searchParams.get("after"), "fixture-cursor");
    if (position === 3) assert.equal((init?.body as URLSearchParams).get("media_type"), "REELS");
    if (position === 5) assert.equal((init?.body as URLSearchParams).get("creation_id"), "300");
    return Response.json(data);
  };
  try {
    const accounts = await exchangeAccounts("instagram", "fixture-code");
    assert.deepEqual(accounts.map(({ id, name }) => [id, name]), [["100", "first"], ["101", "second"]]);
    const account = accounts[1];
    const draft = await prepareReel("instagram", account.id, account.token, "https://example.invalid/video.mp4", "Fixture");
    const post = await submitReel("instagram", account.id, account.token, draft, "Fixture");
    assert.equal(await reelLink("instagram", post, account.token), "https://www.instagram.com/reel/fixture/");
    assert.equal(index, calls.length);
  } finally {
    globalThis.fetch = fetchOriginal;
  }
  console.log("PASS Instagram Unified Login, shared account discovery, and Reel publishing");
}

async function testFacebookDiscovery() {
  Object.assign(process.env, { VIDLASH_FACEBOOK_APP_ID: "111", VIDLASH_FACEBOOK_APP_SECRET: "fixture" });
  let pages = 0;
  let cyclic = true;
  const original = globalThis.fetch;
  globalThis.fetch = async input => {
    assert(input instanceof URL);
    assert.equal(input.origin, "https://graph.facebook.com");
    if (input.pathname.endsWith("/oauth/access_token")) return Response.json({ access_token: "fixture" });
    assert.equal(input.pathname, "/v27.0/me/accounts");
    assert.equal(input.searchParams.get("after"), pages ? String(pages) : null);
    pages++;
    assert(pages <= 20);
    const page = { name: "Fixture", id: "101", access_token: "fixture", tasks: ["CREATE_CONTENT"] };
    return Response.json({
      data: pages === 1
        ? Array.from({ length: 100 }, (_, i) => ({ ...page, id: String(i + 1), tasks: ["ANALYZE"] }))
        : [page, page],
      paging: { next: "https://untrusted.invalid", cursors: { after: cyclic ? "1" : String(pages) } },
    });
  };
  try {
    for (cyclic of [true, false]) {
      pages = 0;
      assert.deepEqual((await exchangeAccounts("facebook", "fixture")).map(row => row.id), ["101"]);
      assert.equal(pages, cyclic ? 2 : 20);
    }
  } finally {
    globalThis.fetch = original;
  }
  console.log("PASS Facebook eligibility on later pages, repeated cursors, account deduplication and page cap");
}

async function testPublicationResponses() {
  const requireLocal = createRequire(import.meta.url);
  const original = globalThis.fetch;
  const stubs = [
    ["../lib/server/auth", { getOwnerId: async () => owner }],
    ["../lib/server/subscriptions", { subscription: async () => true }],
    ["../lib/lessons/jobs-postgres", { ownedArtifacts: async () => ({}) }],
  ] as const;
  const saved = new Map<string, NodeJS.Module | undefined>();
  for (const [name, exports] of stubs) {
    const path = requireLocal.resolve(name);
    saved.set(path, requireLocal.cache[path]);
    requireLocal.cache[path] = { exports, loaded: true, filename: path, id: path } as NodeJS.Module;
  }
  let outcome = "rejected";
  let attempts = 0;
  globalThis.fetch = async input => {
    assert(input instanceof URL);
    if (input.pathname.endsWith("/media")) return Response.json({ id: "333" });
    if (input.pathname.endsWith("/333")) return Response.json({ status_code: "FINISHED" });
    if (input.pathname.endsWith("/444")) return Response.json({ permalink: "https://www.instagram.com/reel/fixture/" });
    assert(input.pathname.endsWith("/media_publish"));
    attempts++;
    if (outcome === "rejected") return Response.json({ error: { code: 190 } }, { status: 400 });
    if (outcome === "timeout") throw new Error("Lost response");
    return Response.json({ id: "444" });
  };
  try {
    const { POST } = requireLocal("../app/api/social/route") as typeof import("../app/api/social/route");
    const publish = (lesson: string) => POST(new Request("https://fixture.invalid/api/social", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "publish", platform: "instagram", account: "100", lesson, caption: "Fixture" }),
    }));
    const before = await balance();
    const video = randomUUID();
    const rejection = await publish(video);
    assert.equal(rejection.status, 409);
    assert.match((await rejection.json()).error, /Reconnect/);
    const [failed] = await publications(owner, video);
    assert.equal(failed.state, "failed");
    await refundPreparation(owner, failed.id, "submitted");
    assert.equal(await balance(), before);
    outcome = "accepted";
    await saveConnections(owner, "instagram", [{ id: "100", name: "Fixture", token: "renewed", expires: null }]);
    assert.equal((await (await publish(video)).json()).post.state, "published");
    assert.equal(await balance(), before - cost);
    assert.equal(attempts, 2);
    outcome = "timeout";
    const otherVideo = randomUUID();
    assert.equal((await publish(otherVideo)).status, 202);
    assert.equal((await (await publish(otherVideo)).json()).post.state, "submitted");
    assert.equal(attempts, 3);
    assert.equal(await balance(), before - cost * 2);
  } finally {
    for (const [path, value] of saved) {
      if (value) requireLocal.cache[path] = value;
      else delete requireLocal.cache[path];
    }
    globalThis.fetch = original;
  }
  console.log("PASS rejected publish refunded once, deliberate retry after reconnect and lost-response duplicate protection");
}

async function main() {
  await testInstagramPublishing();
  await testFacebookDiscovery();
  await pg.exec(`CREATE ROLE vidlash_app; CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY); CREATE SCHEMA vidlash;
    GRANT USAGE ON SCHEMA vidlash TO vidlash_app;
    CREATE TABLE public.credit_ledger(user_id text, delta integer, kind text, reason text, idempotency_key text UNIQUE);
    GRANT SELECT, INSERT ON public.credit_ledger TO vidlash_app;`);
  await pg.exec(await readFile("scripts/db/social-publishing.sql", "utf8"));
  await pg.query("INSERT INTO auth.users VALUES ($1),($2)", [owner, other]);
  await pg.query("INSERT INTO public.credit_ledger VALUES($1,$2,'grant','fixture','fixture')", [owner, cost * 2]);
  Object.assign(globalThis, { vidlashDatabase: {
    execute: (statement: SQL) => pg.transaction(async (tx: typeof pg) => {
      await tx.exec("SET LOCAL ROLE vidlash_app");
      return executor(tx).execute(statement);
    }),
    transaction: (run: (db: ReturnType<typeof executor>) => Promise<unknown>) => pg.transaction(async (tx: typeof pg) => {
      await tx.exec("SET LOCAL ROLE vidlash_app");
      return run(executor(tx));
    }),
  } });

  const token = "fixture-token";
  await saveConnections(owner, "instagram", [{ id: "100", name: "Fixture", token, expires: null }]);
  assert.equal(await connectionToken(owner, "instagram", "100"), token);
  await assert.rejects(connectionToken(other, "instagram", "100"), /Connect this account/);
  assert.notEqual((await pg.query("SELECT token FROM vidlash.social_connections")).rows[0].token, token);
  assert.throws(() => unseal(seal(token, "connection"), "reel-media"));
  const media = mediaTicket(owner, lesson);
  assert.equal(readMediaTicket(media)?.id, lesson);
  assert.equal(readMediaTicket(media + "!"), undefined);
  assert.equal(readMediaTicket(seal(JSON.stringify({ owner, id: lesson, expires: Date.now() - 1 }), "reel-media")), undefined);

  const race = await Promise.all(Array.from({ length: 4 }, () => reservePublication(owner, lesson, "instagram", "100")));
  assert.equal(race.filter(result => result.start).length, 1);
  const id = race[0].post.id;
  assert.equal(await balance(), cost);
  await refundPreparation(owner, id);
  await refundPreparation(owner, id);
  assert.equal(await balance(), cost * 2);
  const retry = await reservePublication(owner, lesson, "instagram", "100");
  assert.notEqual(retry.post.id, id);
  assert.equal((await markSubmitted(owner, retry.post.id)).length, 1);
  await refundPreparation(owner, retry.post.id);
  assert.equal(await balance(), cost);
  assert.equal((await reservePublication(owner, lesson, "instagram", "100")).start, false);
  await saveRemotePost(owner, retry.post.id, "200", "published", "https://www.instagram.com/reel/demo/");
  assert.equal((await publications(owner, lesson))[0].state, "published");
  assert.equal((await publications(other, lesson)).length, 0);
  assert.equal((await reservePublication(owner, lesson, "instagram", "100")).start, false);
  await pg.query("INSERT INTO public.credit_ledger VALUES($1,$2,'grant','fixture','publish-cases')", [owner, cost]);
  await testPublicationResponses();
  await disconnect(owner, "instagram", "100");
  await assert.rejects(connectionToken(owner, "instagram", "100"), /Connect this account/);
  console.log("PASS restricted social storage, token isolation, expiring media access, concurrent publish, one debit and idempotent refunds");
}

void main().finally(() => pg.close());
