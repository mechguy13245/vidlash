import "server-only";
import { beginTrace, renderPhase } from "../server/traces";
import { lessonIssues } from "./messages";
import { DatabaseSync } from "node:sqlite";
import { randomUUID, createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { mkdir, rm, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { type LessonRequest, LessonError, prepareLesson, writeLesson } from "./author";
import { normalizeCaptionStyle, type CaptionStyle } from "./caption-styles";
import type { Lesson, LessonJob, LessonFeedback } from "./types";

// This directory holds private data created after installation. Keep all
// runtime paths out of static Next.js dependency tracing, including startup.
const root = path.resolve(/*turbopackIgnore: true*/ process.env.VIDLASH_DATA_DIR || ".vidlash");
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
    CREATE TABLE IF NOT EXISTS starts (owner TEXT, created INTEGER);
    CREATE INDEX IF NOT EXISTS starts_date ON starts(created);
    CREATE TABLE IF NOT EXISTS draining (token TEXT PRIMARY KEY, heartbeat INTEGER NOT NULL);
  `);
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
  state: LessonJob["status"];
  token: string | null;
  parent: string | null;
  attempts: number;
};
function entry(owner: string, id: string) {
  return db()
    .prepare("SELECT * FROM lessons WHERE owner=? AND id=? AND created>?")
    .get(owner, id, Date.now() - lifetime) as Entry | undefined;
}

export function getJob(owner: string, id: string) {
  const row = entry(owner, id);
  if (!row) throw new LessonError("Video not found. It may have expired.", 404);
  return read(row);
}

// Store at most one voluntary response on the owned job. It shares the
// deletion, expiry and access rules of the video and contains no free text.
export function setFeedback(owner: string, id: string, feedback: LessonFeedback | null) {
  return exclusive(() => {
    const job = getJob(owner, id);
    if (job.status !== "done") throw new LessonError("Only finished videos can receive feedback.", 409);
    if (feedback === null) delete job.feedback;
    else job.feedback = feedback;
    db().prepare("UPDATE lessons SET job=? WHERE owner=? AND id=?").run(JSON.stringify(job), owner, id);
    return feedback;
  });
}

export function listJobs(owner: string) {
  return (
    db()
      .prepare("SELECT job FROM lessons WHERE owner=? AND created>? ORDER BY created DESC, rowid DESC")
      .all(owner, Date.now() - lifetime) as { job: string }[]
  ).map(read);
}

export function enqueue(owner: string, body: LessonRequest, prepared?: Lesson) {
  const hash = createHash("sha256")
    .update(JSON.stringify([body, prepared]))
    .digest("hex");
  return exclusive(() => {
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
    const parent = priorJob?.lesson;
    if (body.captionOnly && !parent) throw new LessonError(lessonIssues.original, 409);
    // A caption-only version is a new export of the exact same lesson.
    // Preserve every visual, source and recording, even after a writer change.
    const lesson = body.captionOnly ? parent : prepared ?? prepareLesson(body, parent);
    const created = Date.now();
    db()
      .prepare("DELETE FROM starts WHERE created < ?")
      .run(created - 3600_000);
    const rate = db()
      .prepare("SELECT count(*) total, count(*) FILTER (WHERE owner=?) personal FROM starts")
      .get(owner)!;
    const active = db()
      .prepare(
        "SELECT count(*) total, count(*) FILTER (WHERE owner=?) personal FROM lessons WHERE state IN ('queued','running')",
      )
      .get(owner)!;
    if (Number(rate.personal) >= 30) throw new LessonError(lessonIssues.hourly, 429);
    if (Number(active.personal) >= 3) throw new LessonError(lessonIssues.limit, 429);
    if (Number(rate.total) >= 120 || Number(active.total) >= 10)
      throw new LessonError(lessonIssues.busy, 429);
    const job: LessonJob = {
      id,
      prompt,
      duration: body.captionOnly && priorJob ? priorJob.duration : duration,
      captionStyle: normalizeCaptionStyle(body.captionStyle ?? priorJob?.captionStyle),
      captionOnly: body.captionOnly,
      parentId,
      lesson,
      status: "queued",
      stage: "Waiting to start",
      progress: 0,
      createdAt: new Date(created).toISOString(),
    };
    db().prepare("INSERT INTO starts VALUES (?,?)").run(owner, created);
    db()
      .prepare("INSERT INTO lessons(owner,id,created,requestHash,job,parent,state) VALUES(?,?,?,?,?,?,?)")
      .run(
        owner,
        id,
        created,
        hash,
        JSON.stringify(job),
        parent && !lesson ? JSON.stringify(parent) : null,
        job.status,
      );
    return job;
  });
}

export function artifactDirectory(owner: string, id: string) {
  const row = entry(owner, id);
  if (row?.state !== "done" || !row.token) throw new LessonError("Video not found.", 404);
  return jobDirectory(row.token);
}

function removeArtifacts(token: string) {
  return rm(jobDirectory(token), { recursive: true, force: true, maxRetries: 3 });
}

export async function deleteJob(owner: string, id: string, { cancel = false } = {}) {
  const token = exclusive(() => {
    const row = entry(owner, id);
    if (!row) throw new LessonError("Video not found.", 404);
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
    db().prepare("DELETE FROM lessons WHERE owner=? AND id=?").run(owner, id);
    return row.token;
  });
  if (token) await removeArtifacts(token);
}

export async function expireJobs() {
  db()
    .prepare("DELETE FROM starts WHERE created < ?")
    .run(Date.now() - 3600_000);
  const rows = db()
    .prepare("DELETE FROM lessons WHERE created<=? RETURNING token")
    .all(Date.now() - lifetime);
  const stopped = db()
    .prepare("DELETE FROM draining WHERE heartbeat<=? RETURNING token")
    .all(Date.now() - lease);
  for (const { token } of [...rows, ...stopped]) if (typeof token === "string") await removeArtifacts(token);
}

function save(row: Entry, job: LessonJob) {
  const changes = db()
    .prepare(
      "UPDATE lessons SET state=?,job=?,heartbeat=?,parent=CASE WHEN ? THEN NULL ELSE parent END WHERE owner=? AND id=? AND token=?",
    )
    .run(
      job.status,
      JSON.stringify(job),
      Date.now(),
      job.status === "done" || job.status === "failed" ? 1 : 0,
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
      .prepare("SELECT * FROM lessons WHERE state IN ('queued','running') ORDER BY created, rowid LIMIT 1")
      .get() as Entry | undefined;
    if (!row) return;
    const previous = row.token;
    row.token = randomUUID();
    const job = read(row);
    Object.assign(job, {
      status: "running",
      stage: job.lesson ? "Preparing scenes" : "Writing the lesson",
      progress: 5,
    });
    db()
      .prepare("UPDATE lessons SET token=?,attempts=attempts+1 WHERE owner=? AND id=?")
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
  captionOnly?: boolean,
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
    const now = Date.now();
    const active = db()
      .prepare("UPDATE lessons SET heartbeat=? WHERE token=? AND state='running'")
      .run(now, row.token);
    if (!active.changes) db().prepare("UPDATE draining SET heartbeat=? WHERE token=?").run(now, row.token);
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
    if (job.captionOnly && !parentDir) throw new LessonError(lessonIssues.original);
    const timeline = await render(
      job.lesson, dir, update, job.duration, parentDir, normalizeCaptionStyle(job.captionStyle), job.captionOnly,
    );
    for (const file of ["video.mp4", "captions.vtt", "poster.jpg"]) {
      if (!(await stat(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ dir, file))).size)
        throw new Error("Empty render asset");
    }
    save(row, { ...job, ...(timeline || {}), status: "done", stage: "Ready", progress: 100 });
    trace?.finish("completed", {seconds:timeline?.seconds, scenes:job.lesson.scenes.length, mode:job.lesson.mode});
  } catch (error) {
    await removeArtifacts(row.token!).catch(() => {});
    const message =
      error instanceof LessonError
        ? error.message
        : lessonIssues.render;
    const failed = save(row, { ...job, status: "failed", stage: "Couldn’t finish", error: message });
    trace?.finish(failed ? "failed" : "cancelled");
    if (failed && !(error instanceof LessonError))
      console.error("[lessons] rendering failed", job.id, error instanceof Error ? error.name : "Error");
  } finally {
    trace?.finish("failed");
    clearInterval(interval);
    db().prepare("DELETE FROM draining WHERE token=?").run(row.token);
  }
  return true;
}

export function needsWorker() {
  return !!db()
    .prepare("SELECT 1 FROM lessons WHERE state='queued' OR (state='running' AND heartbeat<=?) LIMIT 1")
    .get(Date.now() - lease);
}
