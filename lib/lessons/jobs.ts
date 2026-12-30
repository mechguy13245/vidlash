import "server-only";
import { startCost } from "../billing/pricing";
import { ensureSignupGrant, refundIdea } from "../server/credits";
import { store, usingMemoryStore } from "../server/store";
import { beginTrace, renderPhase } from "../server/traces";
import { lessonIssues } from "./messages";
import { DatabaseSync } from "node:sqlite";
import { randomUUID, createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { mkdir, rm, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { type LessonRequest, LessonError, prepareLesson, requestedTemplate, withLessonTemplate, writeLesson } from "./author";
import { normalizeCaptionStyle, type CaptionStyle } from "./caption-styles";
import { FEEDBACK, type Lesson, type LessonJob, type LessonFeedback } from "./types";

// This directory holds private data created after installation. Keep all
// runtime paths out of static Next.js dependency tracing, including startup.
// Account and offline queues must never pick up each other's jobs or refunds.
const root = path.resolve(/*turbopackIgnore: true*/ process.env.VIDLASH_DATA_DIR || ".vidlash", usingMemoryStore() ? "." : "accounts");
const jobDirectory = (token: string) => path.join(/*turbopackIgnore: true*/ root, token);
const lifetime = 7 * 86400_000;
const lease = 90_000;
let connection: DatabaseSync | undefined;
function db() {
  if (connection) return connection;
  mkdirSync(root, { recursive: true, mode: 0o700 });
  const store = new DatabaseSync(path.join(root, "lessons.db"));
  store.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    PRAGMA secure_delete = ON;
    CREATE TABLE IF NOT EXISTS lessons (
      owner TEXT NOT NULL, id TEXT NOT NULL, created INTEGER NOT NULL,
      requestHash TEXT NOT NULL, job TEXT NOT NULL, parent TEXT,
      state TEXT NOT NULL, token TEXT, heartbeat INTEGER, attempts INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(owner, id)
    );
    CREATE INDEX IF NOT EXISTS queue ON lessons(state, created);
    CREATE INDEX IF NOT EXISTS library ON lessons(owner, created);
    CREATE INDEX IF NOT EXISTS attempts_by_token ON lessons(token) WHERE token IS NOT NULL;
    CREATE TABLE IF NOT EXISTS deleted_ideas (
      owner TEXT NOT NULL, id TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(owner, id)
    );
    CREATE TABLE IF NOT EXISTS starts (owner TEXT, created INTEGER);
    CREATE INDEX IF NOT EXISTS starts_date ON starts(created);
    CREATE TABLE IF NOT EXISTS draining (token TEXT PRIMARY KEY, heartbeat INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS cleanup (
      token TEXT PRIMARY KEY NOT NULL, retryAt INTEGER NOT NULL,
      failures INTEGER NOT NULL DEFAULT 0, claim TEXT
    );
    CREATE INDEX IF NOT EXISTS cleanup_due ON cleanup(retryAt);
  `);
  // Migrate existing installations without rewriting the lesson payloads.
  store.exec("BEGIN IMMEDIATE");
  try {
    if (!store.prepare("PRAGMA table_info(lessons)").all().some(column => column.name === "charge"))
      store.exec("ALTER TABLE lessons ADD COLUMN charge TEXT");
    store.exec("CREATE UNIQUE INDEX IF NOT EXISTS lesson_charge ON lessons(charge) WHERE charge IS NOT NULL");
    store.exec("CREATE TABLE IF NOT EXISTS idea_refunds (charge TEXT PRIMARY KEY NOT NULL)");
    store.exec("COMMIT");
  } catch (error) {
    store.exec("ROLLBACK");
    throw error;
  }
  connection = store;
  return store;
}

function exclusive<T>(fn: () => T): T {
  db().exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db().exec("COMMIT");
    return result;
  } catch (error) {
    db().exec("ROLLBACK");
    throw error;
  }
}

function read(row: { job: unknown }): LessonJob {
  return JSON.parse(String(row.job));
}

type Entry = {
  owner: string;
  id: string;
  job: string;
  requestHash: string;
  state: LessonJob["status"] | "holding";
  charge: string | null;
  token: string | null;
  parent: string | null;
  attempts: number;
};
function entry(owner: string, id: string) {
  return db()
    .prepare("SELECT * FROM lessons WHERE owner=? AND id=? AND created>?")
    .get(owner, id.toLowerCase(), Date.now() - lifetime) as Entry | undefined;
}

export function getJob(owner: string, id: string) {
  const row = entry(owner, id);
  if (!row || row.state === "holding") throw new LessonError("Video not found. It may have expired.", 404);
  return read(row);
}

// Store at most one voluntary response on the owned job. It shares the
// deletion, expiry and access rules of the video and contains no free text.
export function setFeedback(owner: string, id: string, feedback: LessonFeedback | null) {
  if (feedback !== null && !FEEDBACK.includes(feedback))
    throw new LessonError("Choose a feedback option or clear the rating.", 400);
  return exclusive(() => {
    const job = getJob(owner, id);
    if (job.status !== "done") throw new LessonError("Only finished videos can receive feedback.", 409);
    if (feedback === null) delete job.feedback;
    else job.feedback = feedback;
    db().prepare("UPDATE lessons SET job=? WHERE owner=? AND id=?").run(JSON.stringify(job), owner, id.toLowerCase());
    return feedback;
  });
}

export function listJobs(owner: string) {
  const cutoff = Date.now() - lifetime;
  // Mirror the worker's FIFO order, including same-millisecond submissions.
  // Only a count crosses library boundaries. Never store a stale position.
  const rows = db().prepare(`
    SELECT l.job, CASE WHEN l.state='queued' THEN 1 + (
      SELECT count(*) FROM lessons ahead
      WHERE ahead.created>? AND ahead.state IN ('queued','running')
        AND (ahead.created, ahead.rowid) < (l.created, l.rowid)
    ) END AS position FROM lessons l
    WHERE l.owner=? AND l.created>? AND l.state!='holding'
    ORDER BY l.created DESC, l.rowid DESC
  `).all(cutoff, owner, cutoff);
  return rows.map((row) => {
    const job = read({ job: row.job });
    if (typeof row.position === "number") job.queuePosition = row.position;
    return job;
  });
}

// A worker can only claim a queued row. Hold the validated start until the
// ledger confirms the debit, including when two requests share the same ID.
export async function startIdea(owner: string, body: LessonRequest) {
  if (process.env.VIDLASH_OFFLINE !== "1" && usingMemoryStore())
    throw new LessonError("Credits are unavailable. Try again later.", 503);
  const job = enqueue(owner, body, undefined, randomUUID());
  const row = entry(owner, job.id);
  if (!row) throw new LessonError("This request is no longer available.", 409);
  if (row.state !== "holding" || !row.charge) return job;
  const charge = row.charge;
  const cost = startCost(body.captionOnly);
  await ensureSignupGrant(owner);
  const result = await store.spend({
    userId: owner, delta: -cost, kind: "spend",
    reason: body.captionOnly ? "Caption style" : job.parentId ? "New version" : "New idea", idempotencyKey: "idea:" + charge,
  });
  const accepted = exclusive(() => {
    if (!result.ok) {
      db().prepare("DELETE FROM lessons WHERE charge=? AND state='holding'").run(charge);
      return false;
    }
    db().prepare("UPDATE lessons SET state='queued' WHERE charge=? AND state='holding'").run(charge);
    return entry(owner, job.id)?.charge === charge;
  });
  if (!result.ok)
    throw new LessonError(`This needs ${cost} credits. You have ${result.balance}.`, 402);
  if (!accepted) {
    if (!result.replayed) await refundIdea(charge);
    throw new LessonError("This request is no longer available.", 409);
  }
  return getJob(owner, job.id);
}

// CLI fixtures and Studio's already-billed render use the internal queue directly.
export function enqueue(owner: string, body: LessonRequest, prepared?: Lesson, charge?: string) {
  body = { ...body, id: body.id.toLowerCase(), parentId: body.parentId?.toLowerCase() };
  const hash = createHash("sha256")
    .update(JSON.stringify([body, prepared]))
    .digest("hex");
  return exclusive(() => {
    if (db().prepare("SELECT 1 FROM deleted_ideas WHERE owner=? AND id=? AND created>?")
      .get(owner, body.id, Date.now() - lifetime)) throw new LessonError("This request is no longer available.", 409);
    const prior = entry(owner, body.id);
    if (prior) {
      if (prior.requestHash !== hash)
        throw new LessonError(lessonIssues.newVersion, 409);
      return read(prior);
    }
    const { id, prompt, parentId } = body;
    const duration =
      parentId && !body.notes && /\b(shorter|more concise|30 seconds?)\b/i.test(prompt)
        ? 30
        : parentId && !body.notes && /\b(longer|more detail(?:ed)?|60 seconds?|one minute)\b/i.test(prompt)
          ? 60
          : body.duration;
    const priorJob = parentId ? getJob(owner, parentId) : undefined;
    if (priorJob && (priorJob.status !== "done" || !priorJob.lesson)) {
      throw new LessonError(lessonIssues.original, 409);
    }
    const original = priorJob?.lesson;
    const parent = original && (original.template === undefined && priorJob.template
      ? withLessonTemplate(original, priorJob.template) : original);
    if (body.captionOnly && !parent) throw new LessonError(lessonIssues.original, 409);
    const template = requestedTemplate(body, parent, prepared);
    // A caption-only version is a new export of the exact same lesson.
    // Preserve every visual, source and recording, even after a writer change.
    const lesson = body.captionOnly ? parent : prepared ? withLessonTemplate(prepared, template) : prepareLesson(body, parent);
    // Only server-prepared edits can copy a prior soundtrack. Verify every
    // line, including scene boundaries, before authorizing stream copy.
    const visualOnly = !!(parent && lesson && !body.captionOnly && !body.notes &&
      lesson.scenes.length === parent.scenes.length &&
      lesson.scenes.every((scene, i) => scene.narration === parent.scenes[i].narration) &&
      lesson.scenes.some((scene, i) => scene.visual !== parent.scenes[i].visual));
    const created = Date.now();
    db()
      .prepare("DELETE FROM starts WHERE created < ?")
      .run(created - 3600_000);
    const rate = db()
      .prepare("SELECT count(*) total, count(*) FILTER (WHERE owner=?) personal FROM starts")
      .get(owner)!;
    const active = db()
      .prepare(
        "SELECT count(*) total, count(*) FILTER (WHERE owner=?) personal FROM lessons WHERE state IN ('holding','queued','running')",
      )
      .get(owner)!;
    if (Number(rate.personal) >= 30) throw new LessonError(lessonIssues.hourly, 429);
    if (Number(active.personal) >= 3) throw new LessonError(lessonIssues.limit, 429);
    if (Number(rate.total) >= 120 || Number(active.total) >= 10)
      throw new LessonError(lessonIssues.busy, 429);
    const job: LessonJob = {
      id,
      prompt,
      duration: (body.captionOnly || visualOnly) && priorJob ? priorJob.duration : duration,
      ...(template ? { template } : {}),
      captionStyle: normalizeCaptionStyle(body.captionStyle ?? priorJob?.captionStyle),
      captionOnly: body.captionOnly,
      visualOnly: visualOnly || undefined,
      parentId,
      lesson,
      status: "queued",
      stage: "Waiting to start",
      progress: 0,
      createdAt: new Date(created).toISOString(),
    };
    db().prepare("INSERT INTO starts VALUES (?,?)").run(owner, created);
    db()
      .prepare("INSERT INTO lessons(owner,id,created,requestHash,job,parent,state,charge) VALUES(?,?,?,?,?,?,?,?)")
      .run(
        owner,
        id,
        created,
        hash,
        JSON.stringify(job),
        parent && !lesson ? JSON.stringify(parent) : null,
        charge ? "holding" : job.status,
        charge ?? null,
      );
    return job;
  });
}

export function artifactDirectory(owner: string, id: string) {
  const row = entry(owner, id);
  if (row?.state !== "done" || !row.token) throw new LessonError("Video not found.", 404);
  return jobDirectory(row.token);
}

// Record the attempt directory in the same transaction that revokes it.
// A cancelled renderer can write again before it stops. A new cleanup request
// invalidates any earlier acknowledgement, even for the same directory.
function queueCleanup(token: string) {
  db().prepare("INSERT OR REPLACE INTO cleanup(token,retryAt) VALUES(?,?)").run(token, Date.now());
}

async function removeArtifacts(token: string) {
  // Claim one directory across processes, without holding a write lock during
  // filesystem operations. A crash leaves the claim eligible after one lease.
  const claim = randomUUID();
  const now = Date.now();
  let failures = 0;
  try {
    const pending = db()
      .prepare("UPDATE cleanup SET claim=?, retryAt=? WHERE token=? AND retryAt<=? RETURNING failures")
      .get(claim, now + lease, token, now);
    if (!pending) return;
    failures = Number(pending.failures);
    // Only server-generated attempt UUIDs can be removed. Fail closed on a
    // corrupt row, including a token still in use by another video.
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(token) ||
      db().prepare("SELECT 1 FROM lessons WHERE token=? AND state IN ('running','done')").get(token)
    ) {
      throw new Error("Unsafe cleanup target");
    }
    await rm(jobDirectory(token), { recursive: true, force: true, maxRetries: 1 });
    db().prepare("DELETE FROM cleanup WHERE token=? AND claim=?").run(token, claim);
  } catch {
    const delay = Math.min(3600_000, 30_000 * 2 ** failures);
    try {
      db()
        .prepare("UPDATE cleanup SET claim=NULL, failures=failures+1, retryAt=? WHERE token=? AND claim=?")
        .run(Date.now() + delay, token, claim);
    } catch {
      // The original cleanup row survives even if the retry write fails.
    }
    console.error("[lessons] media cleanup deferred, retry scheduled");
  }
}

// Commit the need for a refund with the state change. A retry after a crash
// uses the same unique ledger key and never grants the credits twice.
function queueRefund(charge?: string | null) {
  if (charge) db().prepare("INSERT OR IGNORE INTO idea_refunds VALUES (?)").run(charge);
}

async function settleRefunds() {
  const refunds = db().prepare("SELECT charge FROM idea_refunds LIMIT 32").all();
  for (const row of refunds) {
    try {
      await refundIdea(String(row.charge));
      db().prepare("DELETE FROM idea_refunds WHERE charge=?").run(row.charge);
    } catch {
      console.error("[lessons] idea refund pending");
    }
  }
}

export async function deleteJob(owner: string, id: string, { cancel = false } = {}) {
  id = id.toLowerCase();
  const token = exclusive(() => {
    const row = entry(owner, id);
    if (!row) throw new LessonError("Video not found.", 404);
    if (row.state === "holding") throw new LessonError("This idea is still starting.", 409);
    if (row.state === "done" && db().prepare(`
      SELECT 1 FROM lessons WHERE owner=? AND state IN ('holding','queued','running')
        AND json_extract(job,'$.parentId')=?
        AND (json_extract(job,'$.captionOnly') OR json_extract(job,'$.visualOnly')) LIMIT 1
    `).get(owner, id)) throw new LessonError(lessonIssues.inUse, 409);
    if (row.state === "queued") queueRefund(row.charge);
    if (cancel && row.state !== "queued" && row.state !== "running") {
      throw new LessonError("This video has already finished. Refresh to see its result.", 409);
    }
    if (row.state === "running") {
      if (!cancel) throw new LessonError("Wait for rendering to finish before deleting.", 409);
      // Revoke publication immediately, but retain the worker's slot until
      // its next checkpoint and cleanup. Keep no lesson or owner data here.
      db()
        .prepare("INSERT INTO draining SELECT token,heartbeat FROM lessons WHERE owner=? AND id=?")
        .run(owner, id);
    }
    if (row.charge && (row.state === "done" || row.state === "running")) {
      db().prepare("INSERT OR REPLACE INTO deleted_ideas SELECT owner,id,created FROM lessons WHERE owner=? AND id=?").run(owner, id);
    }
    db().prepare("DELETE FROM lessons WHERE owner=? AND id=?").run(owner, id);
    if (row.token) queueCleanup(row.token);
    return row.token;
  });
  if (token) await removeArtifacts(token);
  await settleRefunds();
}

export async function expireJobs() {
  const due = exclusive(() => {
    const now = Date.now();
    db().prepare("DELETE FROM deleted_ideas WHERE created<=?").run(now - lifetime);
    db().prepare("DELETE FROM starts WHERE created < ?").run(now - 3600_000);
    const stale = db().prepare("DELETE FROM lessons WHERE state='holding' AND created<? RETURNING charge").all(now - 300_000);
    for (const row of stale) queueRefund(String(row.charge));
    db().prepare("INSERT OR IGNORE INTO idea_refunds SELECT charge FROM lessons WHERE created<=? AND state IN ('queued','running') AND (state='queued' OR heartbeat<=?) AND charge IS NOT NULL")
      .run(now - lifetime, now - lease);
    // Expired jobs are already invisible to readers. Keep a live renderer's
    // slot and directory until it stops or loses its lease.
    const rows = db()
      .prepare("DELETE FROM lessons WHERE created<=? AND (state!='running' OR heartbeat<=?) RETURNING token")
      .all(now - lifetime, now - lease);
    const stopped = db()
      .prepare("DELETE FROM draining WHERE heartbeat<=? RETURNING token")
      .all(now - lease);
    for (const { token } of [...rows, ...stopped]) if (typeof token === "string") queueCleanup(token);
    return db()
      .prepare("SELECT token FROM cleanup WHERE retryAt<=? ORDER BY retryAt, rowid LIMIT 16")
      .all(Date.now());
  });
  for (const { token } of due) await removeArtifacts(String(token));
  await settleRefunds();
}

function save(row: Entry, job: LessonJob) {
  const changes = db()
    .prepare(
      `UPDATE lessons SET state=?,job=?,heartbeat=?,parent=CASE WHEN ? THEN NULL ELSE parent END,
        token=? WHERE owner=? AND id=? AND token=? AND state='running'`,
    )
    .run(
      job.status,
      JSON.stringify(job),
      Date.now(),
      job.status === "done" || job.status === "failed" ? 1 : 0,
      job.status === "failed" ? null : row.token,
      row.owner,
      row.id,
      row.token,
    ).changes;
  // Cancelled or reassigned jobs cannot publish even if the previous worker
  // reaches its final write. Its error handler must ignore the lost lease.
  if (!changes && job.status !== "failed") throw new Error("Job lease expired");
  return !!changes;
}

// Claim a single render across Next workers. A stale worker can only write to
// its own temporary directory and cannot publish over a newer attempt.
function claim() {
  return exclusive(() => {
    const oldest = Date.now() - lease;
    if (
      db().prepare("SELECT 1 FROM lessons WHERE state='running' AND heartbeat>?").get(oldest) ||
      db().prepare("SELECT 1 FROM draining WHERE heartbeat>?").get(oldest)
    )
      return;
    const row = db()
      .prepare("SELECT * FROM lessons WHERE state IN ('queued','running') AND created>? ORDER BY created, rowid LIMIT 1")
      .get(Date.now() - lifetime) as Entry | undefined;
    if (!row) return;
    const previous = row.token;
    if (previous) queueCleanup(previous);
    row.token = randomUUID();
    const job = read(row);
    Object.assign(job, {
      status: "running",
      stage: job.lesson ? "Preparing scenes" : "Writing the lesson",
      progress: 5,
    });
    db()
      .prepare("UPDATE lessons SET token=?,state='running',attempts=attempts+1 WHERE owner=? AND id=?")
      .run(row.token, row.owner, row.id);
    save(row, job);
    return { row, job, previous };
  });
}

export type Render = (
  lesson: Lesson,
  dir: string,
  update: (stage: string, progress: number) => Promise<void>,
  duration: 30 | 60,
  parentDir?: string,
  captionStyle?: CaptionStyle,
  reuseNarration?: boolean,
) => Promise<void | { sceneStarts: number[]; seconds: number }>;
export async function work(render: Render, onProgress?: (job: LessonJob) => Promise<void> | void) {
  const task = claim();
  if (!task) return false;
  const { row, job, previous } = task;
  const dir = jobDirectory(row.token!);
  const checkLease = () => {
    if (entry(row.owner, row.id)?.token !== row.token) throw new Error("Job lease expired");
  };
  const interval = setInterval(() => {
    try {
      const now = Date.now();
      const active = db()
        .prepare("UPDATE lessons SET heartbeat=? WHERE token=? AND state='running'")
        .run(now, row.token);
      if (!active.changes) db().prepare("UPDATE draining SET heartbeat=? WHERE token=?").run(now, row.token);
    } catch {
      // A transient write failure must not crash the server. If another
      // worker reclaims the lease, save() rejects this attempt's next write.
      console.error("[lessons] could not renew render lease");
    }
  }, 15_000);
  const trace = await beginTrace("lesson.generate", { seconds: job.duration, revision: !!job.parentId });
  try {
    trace?.phase(job.lesson ? "prepare" : "write");
    if (previous) await removeArtifacts(previous);
    if (row.attempts >= 2) throw new LessonError(lessonIssues.interrupted);
    await mkdir(dir, { mode: 0o700 });
    checkLease();
    const update = async (stage: string, progress: number) => {
      trace?.phase(renderPhase(stage));
      job.stage = stage;
      job.progress = progress;
      save(row, job);
      await onProgress?.(job);
    };
    job.lesson ??= await writeLesson(job, row.parent ? JSON.parse(row.parent) : undefined, update);
    await update("Preparing illustrations", 25);
    const text = job.lesson.scenes.map((s) => s.narration).join("\n\n");
    await writeFile(path.join(dir, "transcript.txt"), text + "\n");
    checkLease();
    const parent = job.parentId ? entry(row.owner, job.parentId) : undefined;
    const parentDir = parent?.state === "done" && parent.token ? jobDirectory(parent.token) : undefined;
    if ((job.captionOnly || job.visualOnly) && !parentDir) throw new LessonError(lessonIssues.original);
    const timeline = await render(
      job.lesson, dir, update, job.duration, parentDir, normalizeCaptionStyle(job.captionStyle), job.captionOnly || job.visualOnly,
    );
    for (const file of ["video.mp4", "captions.vtt", "poster.jpg"]) {
      if (!(await stat(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ dir, file))).size)
        throw new Error("Empty render asset");
    }
    save(row, { ...job, ...(timeline || {}), status: "done", stage: "Ready", progress: 100 });
    trace?.finish("completed", {seconds:timeline?.seconds, scenes:job.lesson.scenes.length, mode:job.lesson.mode});
  } catch (error) {
    const message =
      error instanceof LessonError
        ? error.message
        : lessonIssues.render;
    const failed = exclusive(() => {
      // The refund is queued in this transaction, so the flag commits with it
      // or not at all. Jobs without a charge of their own never claim one.
      const refunded = row.charge ? true : undefined;
      const saved = save(row, { ...job, status: "failed", stage: "Couldn’t finish", error: message, refunded });
      if (saved) queueRefund(row.charge);
      queueCleanup(row.token!);
      db().prepare("DELETE FROM draining WHERE token=?").run(row.token);
      return saved;
    });
    await removeArtifacts(row.token!);
    await settleRefunds();
    trace?.finish(failed ? "failed" : "cancelled");
    if (failed && !(error instanceof LessonError)) console.error("[lessons] rendering failed");
  } finally {
    trace?.finish("failed");
    clearInterval(interval);
  }
  return true;
}

export function needsWorker() {
  const now = Date.now();
  return !!db()
    .prepare("SELECT 1 FROM lessons WHERE created>? AND (state='queued' OR (state='running' AND heartbeat<=?)) LIMIT 1")
    .get(now - lifetime, now - lease);
}
