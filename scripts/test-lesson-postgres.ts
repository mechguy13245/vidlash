// Local PostgreSQL engine only. No database service or credentials are used.
import assert from "node:assert/strict";
import { mock } from "node:test";
import { STYLE_COST } from "../lib/billing/pricing";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { PostgresLessonStore, type LessonDatabase, type LessonExecutor } from "../lib/lessons/jobs-postgres";
import { LessonError, RequestBody, type LessonRequest } from "../lib/lessons/author";
import {
  REQUIRED_LESSON_ARTIFACTS, lessonArtifactPrefix, validateArtifactManifest,
  type ArtifactManifest, type ClaimedLesson,
} from "../lib/lessons/connected-types";
import { recoverStudioDispatch, SUBMITTING, DISPATCH_FAILED } from "../lib/server/dispatch-recovery";
import { lessonIssues } from "../lib/lessons/messages";
import { FEEDBACK, type Lesson, type LessonFeedback } from "../lib/lessons/types";

process.env.VIDLASH_OFFLINE = "1";
process.env.VIDLASH_LESSON_MODEL = "off";
interface LocalDatabase {
  exec(query: string): Promise<unknown>;
  query<T = Record<string, unknown>>(query: string, params?: unknown[]): Promise<{ rows: T[] }>;
  transaction<T>(fn: (tx: LocalDatabase) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
const { PGlite } = createRequire(import.meta.url)("@electric-sql/pglite") as { PGlite: new () => LocalDatabase };
const pg = new PGlite();
const dialect = new PgDialect();
const executor = (connection: LocalDatabase): LessonExecutor => ({
  execute(statement: SQL) {
    const query = dialect.sqlToQuery(statement);
    return connection.query(query.sql, query.params);
  },
});
const database: LessonDatabase = {
  execute(statement) {
    return pg.transaction(async tx => {
      await tx.exec("SET LOCAL ROLE vidlash_app");
      return executor(tx).execute(statement);
    });
  },
  transaction<T>(fn: (tx: LessonExecutor) => Promise<T>) {
    return pg.transaction(async tx => {
      await tx.exec("SET LOCAL ROLE vidlash_app");
      return fn(executor(tx));
    });
  },
};
const store = new PostgresLessonStore(() => database);
const body = (extra: Partial<LessonRequest> = {}): LessonRequest => ({
  id: randomUUID(), prompt: "What makes bread rise?", duration: 30, ...extra,
});
const status = (expected: number) => (error: unknown) => error instanceof LessonError && error.status === expected;
const prepared: Lesson = {
  title: "A prepared lesson", mode: "notes", sources: [],
  scenes: [{ heading: "Bread", narration: "Yeast makes gas that helps bread rise.", visual: "bread" }],
};
const artifacts = (attemptId: string): ArtifactManifest => Object.fromEntries([
  ...Object.entries(REQUIRED_LESSON_ARTIFACTS).map(([name, contentType]) =>
    [name, { pathname: lessonArtifactPrefix(attemptId) + name, size: 100, contentType }]),
  [".voice/" + "a".repeat(64) + ".wav", {
    pathname: lessonArtifactPrefix(attemptId) + ".voice/" + "a".repeat(64) + ".wav", size: 48, contentType: "audio/wav",
  }],
]);
const count = async (query: string, values: unknown[] = []) =>
  Number((await pg.query<{ n: number }>(query, values)).rows[0].n);
const balance = (owner: string) => count("SELECT coalesce(sum(delta),0)::int AS n FROM public.credit_ledger WHERE user_id=$1", [owner]);
const reset = () => pg.exec("TRUNCATE vidlash.lesson_cleanup,vidlash.lesson_jobs,vidlash.lesson_attempts,vidlash.lesson_starts,public.credit_ledger RESTART IDENTITY");
const fund = (owner: string, credits = 1000) => pg.query(
  "INSERT INTO public.credit_ledger(user_id,delta,kind,reason,idempotency_key) VALUES($1,$2,'adjust','Local fixture',$3)",
  [owner, credits, randomUUID()],
);
async function claim(): Promise<ClaimedLesson> {
  const task = await store.claimJob();
  assert(task);
  return task;
}
async function clean() {
  let task;
  while ((task = await store.claimCleanup())) {
    await store.finishCleanup(task.attemptId, task.claimId, { stopped: true });
  }
}
async function publish(task: ClaimedLesson) {
  assert(await store.checkpoint(task.attemptId, { lesson: task.job.lesson ?? prepared, progress: 90 }));
  assert(await store.completeJob(task.attemptId, artifacts(task.attemptId)));
}

async function main() {
  await pg.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE SCHEMA auth; CREATE SCHEMA storage; CREATE SCHEMA sealbyte; CREATE SCHEMA gateleaf; CREATE SCHEMA drizzle;
    REVOKE CREATE ON SCHEMA public FROM PUBLIC;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE SQL AS $$SELECT null::uuid$$;
    CREATE TABLE public.profiles(id uuid PRIMARY KEY);
    CREATE TABLE public.projects(id uuid PRIMARY KEY);
    CREATE TABLE public.pipeline_runs(id uuid PRIMARY KEY,user_id text NOT NULL,status text NOT NULL,
      stage text,error text,updated_at timestamptz NOT NULL DEFAULT now());
    CREATE TABLE public.llm_calls(id uuid PRIMARY KEY);
    ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.pipeline_runs ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.llm_calls ENABLE ROW LEVEL SECURITY;
    CREATE TABLE sealbyte.private_data(id uuid PRIMARY KEY);`);
  await pg.exec(await readFile("drizzle/0003_credits.sql", "utf8"));
  await pg.exec(await readFile("scripts/db/vidlash-runtime.sql", "utf8"));
  const migration = await readFile("scripts/db/lesson-jobs.sql", "utf8");
  await pg.exec(migration);
  await pg.exec(migration);
  const audit = await readFile("scripts/db/check-runtime.sql", "utf8");
  assert.deepEqual((await pg.query(audit)).rows, []);
  await pg.exec("GRANT SELECT ON sealbyte.private_data TO vidlash_app");
  assert((await pg.query(audit)).rows.length);
  await pg.exec("REVOKE SELECT ON sealbyte.private_data FROM vidlash_app");
  await pg.exec("GRANT SELECT(id) ON sealbyte.private_data TO vidlash_app");
  assert((await pg.query(audit)).rows.length);
  await pg.exec("REVOKE SELECT(id) ON sealbyte.private_data FROM vidlash_app");
  await pg.exec("GRANT UPDATE ON SEQUENCE vidlash.lesson_jobs_queue_number_seq TO vidlash_app");
  assert((await pg.query(audit)).rows.length);
  await pg.exec("REVOKE UPDATE ON SEQUENCE vidlash.lesson_jobs_queue_number_seq FROM vidlash_app");
  assert.deepEqual((await pg.query(audit)).rows, []);

  await pg.exec(await readFile("scripts/db/subscription-periods.sql", "utf8"));
  assert.deepEqual((await pg.query(audit)).rows, []);
  await pg.exec("GRANT SELECT(provider) ON vidlash.subscription_periods TO vidlash_app");
  assert((await pg.query(audit)).rows.length);
  await pg.exec("REVOKE SELECT(provider) ON vidlash.subscription_periods FROM vidlash_app");
  assert.deepEqual((await pg.query(audit)).rows, []);

  // Repair both possible interruption points without touching recent or acknowledged submissions.
  for (const [owner, stage, age, error] of [
    ["interrupted", SUBMITTING, 11, null], ["refund", SUBMITTING, 1, DISPATCH_FAILED],
    ["accepted", "queued", 15, null], ["fresh", SUBMITTING, 1, null],
  ] as const) {
    const id = randomUUID();
    await pg.query(`INSERT INTO public.pipeline_runs VALUES ($1,$2,$3,$4,$5,now()-$6*interval '1 minute')`,
      [id, owner, error ? "failed" : "queued", stage, error, age]);
    await pg.query(`INSERT INTO public.credit_ledger(user_id,run_id,delta,kind,reason,idempotency_key)
      VALUES ($1,$2,-30,'spend','Studio idea',$3)`, [owner, id, "spend:" + id]);
  }
  await recoverStudioDispatch(database);
  await recoverStudioDispatch(database);
  assert.equal(await balance("interrupted"), 0);
  assert.equal(await balance("refund"), 0);
  assert.equal(await balance("accepted"), -30);
  assert.equal(await balance("fresh"), -30);
  assert.equal(await count("SELECT count(*) AS n FROM public.pipeline_runs WHERE status='failed'"), 2);
  await reset();

  const upper = "ABCDEF01-0000-4000-8000-000000000001";
  const canonical = RequestBody.parse(body({ id: upper }));
  assert.equal(canonical.id, upper.toLowerCase());
  await fund("alice");
  const accepted = await store.startIdea("alice", { ...canonical, id: upper });
  assert.deepEqual(await store.getJob("alice", upper), accepted);
  await assert.rejects(store.getJob("alice", "bad-id"), status(404));
  assert.deepEqual(await store.startIdea("alice", canonical), accepted);
  const beforeCap = await balance("alice");
  const api = mock.method(globalThis, "fetch", async () => Response.json({ data: {
    executions: "50004", executionsLimit: "50000",
    periodStart: new Date(Date.now() - 10000), periodEnd: new Date(Date.now() + 3600000),
  } }));
  Object.assign(process.env, { VERCEL_ENV: "production", VIDLASH_OFFLINE: "0", INNGEST_SIGNING_KEY: "fixture" });
  try {
    await assert.rejects(store.startIdea("alice", body()), status(503));
    assert.equal(await balance("alice"), beforeCap);
    assert.equal(await count("SELECT count(*) AS n FROM vidlash.lesson_jobs"), 1);
    assert.deepEqual(await store.startIdea("alice", canonical), accepted);
    assert.equal(api.mock.callCount(), 1);
    await publish(await claim());
  } finally {
    process.env.VIDLASH_OFFLINE = "1";
    api.mock.restore();
  }
  assert.equal((await store.ownedArtifacts("alice", upper)).job.status, "done");
  await store.setFeedback("alice", upper, "helpful");
  const finished = [canonical];
  for (let i = 0; i < 5; i++) {
    const item = body();
    await store.startIdea("alice", item);
    await publish(await claim());
    finished.push(item);
  }
  await store.startIdea("bob", canonical);
  await store.deleteJob("alice", upper);
  for (const item of finished.slice(1)) await store.deleteJob("alice", item.id);
  assert.deepEqual(await store.listJobs("alice"), []);
  await assert.rejects(store.getJob("alice", upper), status(404));
  await assert.rejects(store.ownedArtifacts("alice", upper), status(404));
  assert.equal(await count("SELECT count(*) AS n FROM vidlash.lesson_cleanup"), 6);
  assert(await store.hasClaimableJob());
  assert.equal((await claim()).owner, "bob");
  const beforeReplay = await balance("alice");
  await assert.rejects(new PostgresLessonStore(() => database).startIdea("alice", canonical), status(409));
  await assert.rejects(store.startIdea("alice", { ...canonical, prompt: "Different idea" }), status(409));
  assert.equal(await balance("alice"), beforeReplay);
  await store.startIdea("alice", body());
  assert.equal(await balance("alice"), beforeReplay - 30);
  await pg.exec("UPDATE vidlash.lesson_jobs SET created_at=now()-interval '8 days',expires_at=now()-interval '1 day' WHERE job='{}'::jsonb");
  await store.recoverJobs();
  assert.equal(await count("SELECT count(*) AS n FROM vidlash.lesson_jobs WHERE job='{}'::jsonb"), 0);
  await reset();

  // A replay or stale lease cannot pay for speech twice, and no sandbox was launched.
  const speech = body();
  await store.startIdea("alice", speech);
  const voice = await claim();
  assert(await store.reserveNarration(voice.attemptId));
  assert.equal(await store.reserveNarration(voice.attemptId), false);
  assert(!("narrationReserved" in await store.startIdea("alice", speech)));
  assert(!("narrationReserved" in await store.getJob("alice", speech.id)));
  assert(!("narrationReserved" in (await store.listJobs("alice"))[0]));
  await pg.exec("UPDATE vidlash.lesson_attempts SET lease_until=now()-interval '1 second'");
  await store.recoverJobs();
  assert.equal((await store.getJob("alice", speech.id)).status, "failed");
  assert.equal(await balance("alice"), 30);
  await reset();

  // Execute the real Inngest handler, with the in-process database and a failing fetch fixture.
  const context = globalThis as typeof globalThis & { vidlashDatabase?: LessonDatabase };
  const priorFetch = globalThis.fetch;
  const priorEnv = process.env;
  const first = body();
  await store.startIdea("alice", first);
  await store.startIdea("bob", body());
  let speechRequests = 0;
  try {
    context.vidlashDatabase = database;
    process.env = { ...priorEnv, VIDLASH_OFFLINE: "0", VIDLASH_HOSTED_NARRATION: "1",
      VIDLASH_NARRATION_PROVIDER: "fal", VIDLASH_LESSON_WRITER_OWNER: "", FAL_KEY: "fixture" };
    globalThis.fetch = async url => {
      if (String(url).startsWith("https://fal.run/")) speechRequests++;
      return new Response("fixture", { status: 503 });
    };
    const { lessonGeneration } = createRequire(import.meta.url)("../lib/inngest/lessons");
    const step = { run: (_: string, fn: () => unknown) => fn(), sendEvent: async () => {} };
    await lessonGeneration.fn({ step });
  } finally {
    globalThis.fetch = priorFetch;
    process.env = priorEnv;
    delete context.vidlashDatabase;
  }
  assert.equal(speechRequests, 1);
  assert.equal((await store.getJob("alice", first.id)).error, lessonIssues.narration);
  assert.equal(await balance("alice"), 30);
  assert.equal(await count("SELECT count(*) AS n FROM vidlash.lesson_attempts WHERE launch_pending"), 0);
  assert.equal((await claim()).owner, "bob");
  await reset();
  console.log("PASS Studio dispatch recovery, normalized IDs, deleted receipts, independent cleanup and speech failure");

  assert.equal(await store.hasClaimableJob(), false);
  const request = body();
  const starts = await Promise.all([store.startIdea("alice", request), store.startIdea("alice", request)]);
  assert.deepEqual(starts[0], starts[1]);
  assert.equal(await balance("alice"), 0);
  assert.equal(await count("SELECT count(*)::int AS n FROM public.credit_ledger WHERE kind='spend'"), 1);
  await assert.rejects(store.startIdea("alice", { ...request, duration: 60 }), status(409));
  await assert.rejects(store.startIdea("alice", body()), status(402));
  assert.equal((await store.listJobs("alice")).length, 1);
  await store.startIdea("bob", request);
  assert.equal(await store.hasClaimableJob(), true);
  assert.equal((await store.listJobs("alice"))[0].queuePosition, 1);
  assert.equal((await store.listJobs("bob"))[0].queuePosition, 2);
  await assert.rejects(store.getJob("mallory", request.id), status(404));
  await assert.rejects(store.ownedArtifacts("bob", request.id), status(404));
  const competing = await Promise.all(Array.from({ length: 20 }, () => store.claimJob()));
  assert.equal(competing.filter(Boolean).length, 1);
  assert.equal(competing.find(Boolean)?.owner, "alice");
  assert.equal(await store.hasClaimableJob(), false);
  await publish(competing.find(Boolean)!);
  assert.equal(await store.hasClaimableJob(), true);
  assert.equal((await store.listJobs("bob"))[0].queuePosition, 1);
  assert(!JSON.stringify(await store.getJob("alice", request.id)).includes("vidlash/lessons/"));
  assert.equal((await store.ownedArtifacts("alice", request.id)).manifest["video.mp4"].size, 100);
  await assert.rejects(store.ownedArtifacts("mallory", request.id), status(404));
  for (const feedback of FEEDBACK) {
    assert.equal(await store.setFeedback("alice", request.id, feedback), feedback);
    // Replaying a selection is harmless; values survive fresh store instances.
    assert.equal(await store.setFeedback("alice", request.id, feedback), feedback);
    assert.equal((await new PostgresLessonStore(() => database).getJob("alice", request.id)).feedback, feedback);
    await assert.rejects(store.setFeedback("mallory", request.id, feedback), status(404));
    await assert.rejects(store.setFeedback("bob", request.id, feedback), status(409));
    assert.equal((await store.getJob("alice", request.id)).feedback, feedback);
    assert.equal((await store.getJob("bob", request.id)).feedback, undefined);
  }
  await assert.rejects(store.setFeedback("alice", request.id, "private free text" as LessonFeedback), status(400));
  assert.equal((await store.getJob("alice", request.id)).feedback, "misleading-visuals");
  await assert.rejects(store.setFeedback("mallory", request.id, null), status(404));
  await store.setFeedback("alice", request.id, null);
  await store.setFeedback("alice", request.id, null);
  assert.equal((await store.getJob("alice", request.id)).feedback, undefined);

  await reset();
  await pg.exec("ALTER TABLE vidlash.lesson_jobs ADD CONSTRAINT reject_fixture CHECK(owner <> 'rollback-owner')");
  await assert.rejects(store.startIdea("rollback-owner", body()));
  assert.equal(await count("SELECT count(*)::int AS n FROM public.credit_ledger"), 0);
  assert.equal(await count("SELECT count(*)::int AS n FROM vidlash.lesson_starts"), 0);
  await pg.exec("ALTER TABLE vidlash.lesson_jobs DROP CONSTRAINT reject_fixture");
  const paid = body();
  await store.startIdea("alice", paid);
  await store.deleteJob("alice", paid.id, { cancel: true });
  assert.equal(await balance("alice"), 30);
  await store.recoverJobs();
  await store.startIdea("alice", paid);
  assert.equal(await balance("alice"), 0);
  assert.equal(await count("SELECT count(*)::int AS n FROM public.credit_ledger WHERE kind='spend'"), 2);
  const firstAttempt = await claim();
  await pg.query("UPDATE vidlash.lesson_attempts SET lease_until=now()-interval '1 second' WHERE id=$1", [firstAttempt.attemptId]);
  assert.equal(await store.heartbeat(firstAttempt.attemptId), false);
  assert.equal(await store.checkpoint(firstAttempt.attemptId, { progress: 80 }), false);
  assert.equal(await store.completeJob(firstAttempt.attemptId, artifacts(firstAttempt.attemptId)), false);
  await store.recoverJobs();
  assert.equal((await store.getJob("alice", paid.id)).status, "queued");
  assert(await store.hasClaimableJob(), "a stale writer never launched a Sandbox");
  await clean();
  const secondAttempt = await claim();
  assert.notEqual(firstAttempt.attemptId, secondAttempt.attemptId);
  assert.equal(await store.failJob(firstAttempt.attemptId, "late failure"), false);
  await pg.query("UPDATE vidlash.lesson_attempts SET lease_until=now()-interval '1 second' WHERE id=$1", [secondAttempt.attemptId]);
  await store.recoverJobs();
  await store.recoverJobs();
  const interrupted = await store.getJob("alice", paid.id);
  assert.equal(interrupted.status, "failed");
  assert.equal(interrupted.refunded, true);
  assert.equal((await store.listJobs("alice"))[0].refunded, true);
  await assert.rejects(store.getJob("bob", paid.id), status(404));
  assert.deepEqual(await store.listJobs("bob"), []);
  assert.equal(await balance("alice"), 30);
  assert.equal(await count("SELECT count(*)::int AS n FROM public.credit_ledger WHERE kind='refund'"), 2);
  await clean();
  assert.equal(await store.claimJob(), null);

  await reset();
  const studio = body();
  await Promise.all([store.enqueuePrepared("studio", studio, prepared), store.enqueuePrepared("studio", studio, prepared)]);
  assert.equal(await count("SELECT count(*)::int AS n FROM public.credit_ledger"), 0);
  const studioAttempt = await claim();
  await store.failJob(studioAttempt.attemptId, "private provider diagnostic");
  assert.equal((await store.getJob("studio", studio.id)).error, "Couldn't finish the video. Try again or edit the script.");
  assert.equal((await store.getJob("studio", studio.id)).refunded, undefined, "Studio owns its own refund");
  assert.equal(await count("SELECT count(*)::int AS n FROM public.credit_ledger"), 0);
  await clean();

  // A retry is not a refund. The final failure is, once the ledger holds it.
  await reset();
  const retried = body();
  await store.startIdea("alice", retried);
  assert(await store.failJob((await claim()).attemptId, lessonIssues.render, { retryable: true }));
  assert.equal((await store.getJob("alice", retried.id)).status, "queued");
  assert.equal((await store.getJob("alice", retried.id)).refunded, undefined);
  assert.equal(await balance("alice"), 0);
  await clean();
  assert(await store.failJob((await claim()).attemptId, lessonIssues.render));
  assert.equal((await store.getJob("alice", retried.id)).status, "failed");
  assert.equal((await store.getJob("alice", retried.id)).refunded, true);
  assert.equal(await balance("alice"), 30);
  await clean();
  // Without this job's own debit in the ledger there is nothing to return or claim.
  const unbilled = body();
  await store.startIdea("alice", unbilled);
  await pg.query(`DELETE FROM public.credit_ledger WHERE idempotency_key =
    'idea:' || (SELECT charge::text FROM vidlash.lesson_jobs WHERE id=$1)`, [unbilled.id]);
  assert(await store.failJob((await claim()).attemptId, lessonIssues.render));
  assert.equal((await store.getJob("alice", unbilled.id)).status, "failed");
  assert.equal((await store.getJob("alice", unbilled.id)).refunded, undefined);
  assert.equal(await count("SELECT count(*)::int AS n FROM public.credit_ledger WHERE kind='refund'"), 1);
  await clean();

  await reset();
  await fund("alice");
  const original = body();
  await store.startIdea("alice", original);
  const parent = await claim();
  await publish(parent);
  const revision = body({ parentId: original.id, captionOnly: true, captionStyle: "classic" });
  await assert.rejects(store.startIdea("bob", revision), status(404));
  const beforeStyle = await balance("alice");
  await store.startIdea("alice", revision);
  // A caption-style-only version reuses narration and drawings, so it costs less.
  assert.equal(await balance("alice"), beforeStyle - STYLE_COST);
  assert.equal(await count("SELECT count(*)::int AS n FROM public.credit_ledger WHERE user_id='alice' AND reason='Caption style' AND delta=$1", [-STYLE_COST]), 1);
  await assert.rejects(store.deleteJob("alice", original.id), status(409));
  const child = await claim();
  assert.deepEqual(child.parentManifest, artifacts(parent.attemptId));
  assert.deepEqual(child.job.lesson, parent.job.lesson);
  await publish(child);
  await store.deleteJob("alice", original.id);
  await clean();
  assert.equal((await store.getJob("alice", revision.id)).status, "done");
  assert.deepEqual((await store.ownedArtifacts("alice", revision.id)).manifest, artifacts(child.attemptId));

  await reset();
  await fund("alice");
  const cancelled = body();
  await store.startIdea("alice", cancelled);
  const running = await claim();
  assert(await store.beginSandboxLaunch(running.attemptId));
  assert.equal(await store.beginSandboxLaunch(running.attemptId), false);
  const beforeCancel = await balance("alice");
  await store.deleteJob("alice", cancelled.id, { cancel: true });
  assert.equal(await balance("alice"), beforeCancel);
  assert.equal(await store.claimCleanup(), null, "unknown Sandbox launch remains reserved");
  const next = body();
  await store.startIdea("alice", next);
  assert.equal(await store.claimJob(), null);
  const handle = { sandboxId: "sbx_local_test", cmdId: "cmd_local_test" };
  assert.equal(await store.setSandboxHandle(running.attemptId, handle), false, "late handle is saved after cancellation");
  assert.deepEqual(await store.getSandboxHandle(running.attemptId), handle);
  assert.equal(await store.completeJob(running.attemptId, artifacts(running.attemptId)), false);
  let cleanup = await store.claimCleanup();
  assert(cleanup);
  assert.deepEqual(cleanup.sandbox, handle);
  await store.finishCleanup(cleanup.attemptId, cleanup.claimId, { stopped: false, error: true });
  assert.equal(await store.claimCleanup(), null);
  assert.equal(await store.claimJob(), null);
  await pg.exec("UPDATE vidlash.lesson_cleanup SET retry_at=now()");
  cleanup = await store.claimCleanup();
  assert(cleanup);
  await store.setSandboxHandle(running.attemptId, handle);
  await store.finishCleanup(cleanup.attemptId, cleanup.claimId, { stopped: true });
  assert.equal(await store.claimJob(), null, "new cleanup request invalidates the old acknowledgement");
  await clean();
  assert.equal((await claim()).job.id, next.id);

  await reset();
  const acknowledged = body();
  await store.startIdea("alice", acknowledged);
  const committed = await claim();
  assert(await store.beginSandboxLaunch(committed.attemptId));
  assert(await store.setSandboxHandle(committed.attemptId, handle));
  await publish(committed);
  assert.equal(await store.setSandboxHandle(committed.attemptId, handle), false);
  assert.equal(await store.claimCleanup(), null, "late start acknowledgement cannot revoke a completed video");
  assert.deepEqual((await store.ownedArtifacts("alice", acknowledged.id)).manifest, artifacts(committed.attemptId));
  assert.equal(await store.failJob(committed.attemptId, "late failure"), false);

  await reset();
  const lost = body();
  await store.startIdea("alice", lost);
  const unknown = await claim();
  await store.beginSandboxLaunch(unknown.attemptId);
  await store.deleteJob("alice", lost.id, { cancel: true });
  await pg.exec("UPDATE vidlash.lesson_attempts SET cleanup_after=now()-interval '1 second'");
  cleanup = await store.claimCleanup();
  assert(cleanup?.launchPending);
  await store.finishCleanup(cleanup.attemptId, cleanup.claimId, { stopped: true });
  assert.equal(await count("SELECT count(*)::int AS n FROM vidlash.lesson_attempts"), 0);

  await reset();
  const expired = body();
  await store.startIdea("alice", expired);
  const expiring = await claim();
  await publish(expiring);
  await pg.exec("UPDATE vidlash.lesson_jobs SET created_at=now()-interval '8 days',expires_at=now()-interval '1 day'");
  await assert.rejects(store.getJob("alice", expired.id), status(404));
  await assert.rejects(store.ownedArtifacts("alice", expired.id), status(404));
  await store.recoverJobs();
  assert.equal(await balance("alice"), 0, "completed expiry does not refund");
  assert(await store.claimCleanup());
  await reset();
  await store.startIdea("alice", body());
  await pg.exec("UPDATE vidlash.lesson_jobs SET created_at=now()-interval '8 days',expires_at=now()-interval '1 day'");
  await store.recoverJobs();
  assert.equal(await balance("alice"), 30, "queued expiry refunds once");
  await store.recoverJobs();
  assert.equal(await balance("alice"), 30);

  await reset();
  for (let i = 0; i < 3; i++) await store.enqueuePrepared("one", body(), prepared);
  await assert.rejects(store.enqueuePrepared("one", body(), prepared), status(429));
  for (let i = 0; i < 7; i++) await store.enqueuePrepared("user-" + i, body(), prepared);
  await assert.rejects(store.enqueuePrepared("another", body(), prepared), status(429));
  await reset();
  await pg.exec("INSERT INTO vidlash.lesson_starts(owner) SELECT 'one' FROM generate_series(1,30)");
  await assert.rejects(store.enqueuePrepared("one", body(), prepared), status(429));
  await pg.exec("INSERT INTO vidlash.lesson_starts(owner) SELECT 'other' FROM generate_series(1,90)");
  await assert.rejects(store.enqueuePrepared("fresh", body(), prepared), status(429));

  const attempt = randomUUID();
  const valid = artifacts(attempt);
  assert.deepEqual(validateArtifactManifest(attempt, valid), valid);
  assert.throws(() => validateArtifactManifest(randomUUID(), valid));
  assert.throws(() => validateArtifactManifest(attempt, { ...valid, "../leak": valid["video.mp4"] }));
  assert.throws(() => validateArtifactManifest(attempt, { ...valid, "video.mp4": { ...valid["video.mp4"], size: 0 } }));
  assert.throws(() => validateArtifactManifest(attempt, { ...valid, "video.mp4": { ...valid["video.mp4"], pathname: "https://example.invalid/private" } }));
  console.log("PASS PostgreSQL migration/grants, atomic billing and rollback, ownership, duplicate/FIFO admission, lease fencing and two attempts, parent reuse, refunds and refund flags, cancellation, cleanup retries and lost acknowledgements, expiry, and private artifact validation");
}

main().finally(() => pg.close()).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
