import "server-only";
import { hasGenerationCapacity } from "../inngest/capacity";
import { createHash, randomUUID } from "node:crypto";
import { sql, type SQL } from "drizzle-orm";
import { STARTING_CREDITS, startCost } from "../billing/pricing";
import { getDatabase } from "../db";
import { LessonError, lessonId, prepareLesson, requestedTemplate, withLessonTemplate, type LessonRequest } from "./author";
import { normalizeCaptionStyle } from "./caption-styles";
import { lessonIssues, lessonMessage } from "./messages";
import { FEEDBACK, type Lesson, type LessonFeedback, type LessonJob } from "./types";
import {
  lessonArtifactPrefix, validateArtifactManifest,
  type ArtifactManifest, type ClaimedLesson, type CleanupTask, type LessonTimeline, type SandboxHandle,
} from "./connected-types";

/** Injection permits the same SQL to be exercised against a local PostgreSQL engine. */
export interface LessonExecutor { execute(query: SQL): PromiseLike<unknown> }
export interface LessonDatabase extends LessonExecutor {
  transaction<T>(fn: (tx: LessonExecutor) => Promise<T>): Promise<T>;
}
type JobRow = {
  owner: string; id: string; job: LessonJob & { narrationReserved?: true }; parent: Lesson | null; parent_id: string | null;
  request_hash: string; state: LessonJob["status"]; charge: string | null; attempt_id: string | null; attempts: number;
};
type AttemptRow = {
  id: string; state: "running" | "draining" | "done" | "stopped";
  sandbox: SandboxHandle | null; launch_pending: boolean; cleanup_after: string;
  manifest: ArtifactManifest | null;
};
type Checkpoint = Partial<Pick<LessonJob, "stage" | "progress" | "lesson">>;
const payload = (value: unknown) => JSON.stringify(value);
function publicJob(value: JobRow["job"]): LessonJob {
  const job = structuredClone(value);
  delete job.narrationReserved;
  return job;
}

function lookupId(value: string) {
  const parsed = lessonId.safeParse(value);
  if (!parsed.success) throw missing();
  return parsed.data;
}
const missing = () => new LessonError("Video not found. It may have expired.", 404);

async function rows<T>(db: LessonExecutor, query: SQL): Promise<T[]> {
  const result = await db.execute(query);
  return (Array.isArray(result) ? result : (result as { rows: T[] }).rows) as T[];
}

export class PostgresLessonStore {
  constructor(private readonly database: () => LessonDatabase = getDatabase) {}

  private locked<T>(fn: (tx: LessonExecutor) => Promise<T>) {
    return this.database().transaction(async tx => {
      // The two-int namespace cannot collide with the ledger's one-bigint lock.
      // All queue mutations take this lock before any per-user ledger lock.
      await tx.execute(sql`SELECT pg_advisory_xact_lock(1818588014, 1)`);
      return fn(tx);
    });
  }

  private async entry(tx: LessonExecutor, owner: string, id: string) {
    const [row] = await rows<JobRow>(tx, sql`SELECT * FROM vidlash.lesson_jobs
      WHERE owner=${owner} AND id=${lookupId(id)}::uuid AND expires_at>now() AND job <> '{}'::jsonb`);
    return row;
  }

  async getJob(owner: string, id: string): Promise<LessonJob> {
    const row = await this.entry(this.database(), owner, id);
    if (!row) throw missing();
    return publicJob(row.job);
  }

  async listJobs(owner: string): Promise<LessonJob[]> {
    const found = await rows<{ job: LessonJob; position: number | null }>(this.database(), sql`
      SELECT j.job, CASE WHEN j.state='queued' THEN (1 + (
        SELECT count(*) FROM vidlash.lesson_jobs ahead WHERE ahead.expires_at>now()
          AND ahead.state IN ('queued','running')
          AND (ahead.created_at,ahead.queue_number)<(j.created_at,j.queue_number)
      ))::int END AS position FROM vidlash.lesson_jobs j
      WHERE j.owner=${owner} AND j.expires_at>now() AND j.job <> '{}'::jsonb ORDER BY j.created_at DESC,j.queue_number DESC`);
    return found.map(({ job, position }) => {
      const result = publicJob(job);
      if (position !== null) result.queuePosition = Number(position);
      return result;
    });
  }

  async setFeedback(owner: string, id: string, feedback: LessonFeedback | null) {
    if (feedback !== null && !FEEDBACK.includes(feedback))
      throw new LessonError("Choose a feedback option or clear the rating.", 400);
    return this.locked(async tx => {
      const row = await this.entry(tx, owner, id);
      if (!row) throw missing();
      if (row.state !== "done") throw new LessonError("Only finished videos can receive feedback.", 409);
      if (feedback === null) delete row.job.feedback;
      else row.job.feedback = feedback;
      await tx.execute(sql`UPDATE vidlash.lesson_jobs SET job=${payload(row.job)}::jsonb
        WHERE owner=${owner} AND id=${lookupId(id)}::uuid`);
      return feedback;
    });
  }

  async startIdea(owner: string, body: LessonRequest): Promise<LessonJob> {
    return this.enqueue(owner, body);
  }

  /** Internal only: Studio has already charged its run and owns any refund. */
  async enqueuePrepared(owner: string, body: LessonRequest, prepared: Lesson): Promise<LessonJob> {
    if (!prepared || !prepared.scenes.length) throw new Error("A prepared lesson is required.");
    return this.enqueue(owner, body, prepared);
  }

  private async enqueue(owner: string, body: LessonRequest, prepared?: Lesson): Promise<LessonJob> {
    body = { ...body, id: lookupId(body.id), parentId: body.parentId && lookupId(body.parentId) };
    const capacity = !!prepared || await hasGenerationCapacity();
    const requestHash = createHash("sha256").update(JSON.stringify([body, prepared])).digest("hex");
    return this.locked(async tx => {
      await this.recover(tx);
      const prior = await this.entry(tx, owner, body.id);
      if (prior) {
        if (prior.request_hash !== requestHash) {
          // Pre-normalization rows may have been hashed using uppercase UUIDs.
          const legacy = { ...body, id: prior.job.id, parentId: prior.job.parentId };
          if (legacy.parentId?.toLowerCase() !== body.parentId ||
              prior.request_hash !== createHash("sha256").update(JSON.stringify([legacy, prepared])).digest("hex"))
            throw new LessonError(lessonIssues.newVersion, 409);
        }
        return publicJob(prior.job);
      }
      if ((await rows(tx, sql`SELECT 1 FROM vidlash.lesson_jobs WHERE owner=${owner} AND id=${body.id}::uuid`)).length)
        throw new LessonError("This request is no longer available.", 409);
      if (!capacity) throw new LessonError(lessonIssues.capacity, 503);
      const parentRow = body.parentId ? await this.entry(tx, owner, body.parentId) : undefined;
      if (body.parentId && !parentRow) throw missing();
      if (parentRow && (parentRow.state !== "done" || !parentRow.job.lesson))
        throw new LessonError(lessonIssues.original, 409);
      const priorJob = parentRow?.job;
      const original = priorJob?.lesson;
      const parent = original && (original.template === undefined && priorJob.template
        ? withLessonTemplate(original, priorJob.template) : original);
      if (body.captionOnly && !parent) throw new LessonError(lessonIssues.original, 409);
      const template = requestedTemplate(body, parent, prepared);
      const lesson = body.captionOnly ? parent : prepared ? withLessonTemplate(prepared, template) : prepareLesson(body, parent, owner);
      const visualOnly = !!(parent && lesson && !body.captionOnly && !body.notes &&
        lesson.scenes.length === parent.scenes.length &&
        lesson.scenes.every((scene, i) => scene.narration === parent.scenes[i].narration) &&
        lesson.scenes.some((scene, i) => scene.visual !== parent.scenes[i].visual));
      const duration = body.parentId && !body.notes && /\b(shorter|more concise|30 seconds?)\b/i.test(body.prompt) ? 30
        : body.parentId && !body.notes && /\b(longer|more detail(?:ed)?|60 seconds?|one minute)\b/i.test(body.prompt) ? 60
          : body.duration;
      const [rate] = await rows<{ personal: number; total: number }>(tx, sql`
        SELECT count(*)::int AS total,count(*) FILTER (WHERE owner=${owner})::int AS personal
        FROM vidlash.lesson_starts WHERE created_at>now()-interval '1 hour'`);
      const [active] = await rows<{ personal: number; total: number }>(tx, sql`
        SELECT count(*)::int AS total,count(*) FILTER (WHERE owner=${owner})::int AS personal
        FROM vidlash.lesson_jobs WHERE state IN ('queued','running')`);
      if (rate.personal >= 30) throw new LessonError(lessonIssues.hourly, 429);
      if (active.personal >= 3) throw new LessonError(lessonIssues.limit, 429);
      if (rate.total >= 120 || active.total >= 10) throw new LessonError(lessonIssues.busy, 429);

      // Must be identical to PostgresCredits.spend: separate locks could overdraw
      // when an export and a lesson start spend the same wallet concurrently.
      const charge = prepared ? null : randomUUID();
      const cost = startCost(body.captionOnly);
      if (charge) {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${owner}))`);
        await tx.execute(sql`INSERT INTO public.credit_ledger(user_id,delta,kind,reason,idempotency_key)
          VALUES (${owner},${STARTING_CREDITS},'grant','Welcome credits',${"grant:signup:" + owner})
          ON CONFLICT (idempotency_key) DO NOTHING`);
        const [wallet] = await rows<{ balance: number }>(tx, sql`SELECT coalesce(sum(delta),0)::int AS balance
          FROM public.credit_ledger WHERE user_id=${owner}`);
        if (wallet.balance < cost)
          throw new LessonError(`This needs ${cost} credits. You have ${wallet.balance}.`, 402);
      }
      const [clock] = await rows<{ instant: string }>(tx, sql`SELECT now()::text AS instant`);
      const job: LessonJob = {
        id: body.id, prompt: body.prompt,
        duration: (body.captionOnly || visualOnly) && priorJob ? priorJob.duration : duration,
        ...(template ? { template } : {}),
        captionStyle: normalizeCaptionStyle(body.captionStyle ?? priorJob?.captionStyle),
        captionOnly: body.captionOnly, visualOnly: visualOnly || undefined,
        parentId: body.parentId, lesson, status: "queued", stage: "Waiting to start", progress: 0,
        createdAt: new Date(clock.instant).toISOString(),
      };
      if (charge) await tx.execute(sql`INSERT INTO public.credit_ledger(user_id,delta,kind,reason,idempotency_key)
        VALUES (${owner},${-cost},'spend',${body.captionOnly ? "Caption style" : body.parentId ? "New version" : "New idea"},${"idea:" + charge})`);
      await tx.execute(sql`INSERT INTO vidlash.lesson_starts(owner) VALUES (${owner})`);
      await tx.execute(sql`INSERT INTO vidlash.lesson_jobs(owner,id,request_hash,job,parent,parent_id,state,charge)
        VALUES (${owner},${body.id}::uuid,${requestHash},${payload(job)}::jsonb,
          ${parent && !lesson ? payload(parent) : null}::jsonb,${body.parentId ?? null}::uuid,'queued',${charge}::uuid)`);
      return JSON.parse(payload(job)) as LessonJob;
    });
  }

  /** True only when this owner's ledger holds the refund for this job's own charge. */
  private async refund(tx: LessonExecutor, row: JobRow) {
    if (!row.charge) return false;
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${row.owner}))`);
    await tx.execute(sql`INSERT INTO public.credit_ledger(user_id,delta,kind,reason,idempotency_key)
      SELECT user_id,-delta,'refund','Unfinished idea',${"refund-idea:" + row.charge}
      FROM public.credit_ledger WHERE idempotency_key=${"idea:" + row.charge}
        AND user_id=${row.owner} AND delta<0 ON CONFLICT (idempotency_key) DO NOTHING`);
    const recorded = await rows(tx, sql`SELECT 1 FROM public.credit_ledger
      WHERE idempotency_key=${"refund-idea:" + row.charge} AND user_id=${row.owner}
        AND kind='refund' AND delta>0 LIMIT 1`);
    return recorded.length > 0;
  }

  private async queueCleanup(tx: LessonExecutor, attemptId: string) {
    // Published media needs file deletion, but no longer holds render capacity.
    await tx.execute(sql`UPDATE vidlash.lesson_attempts
      SET state=CASE WHEN state IN ('done','stopped') OR (NOT launch_pending AND sandbox IS NULL) THEN 'stopped' ELSE 'draining' END
      WHERE id=${attemptId}::uuid`);
    // Invalidate a prior acknowledgement when cancellation races a late handle.
    await tx.execute(sql`INSERT INTO vidlash.lesson_cleanup(attempt_id)
      VALUES (${attemptId}::uuid) ON CONFLICT (attempt_id) DO UPDATE
      SET retry_at=now(),claim=NULL,failures=0`);
  }

  async deleteJob(owner: string, id: string, { cancel = false } = {}) {
    await this.locked(async tx => {
      const row = await this.entry(tx, owner, id);
      if (!row) throw missing();
      if (cancel && row.state !== "queued" && row.state !== "running")
        throw new LessonError("This video has already finished. Refresh to see its result.", 409);
      if (row.state === "running" && !cancel)
        throw new LessonError("Wait for rendering to finish before deleting.", 409);
      if (row.state === "done") {
        const children = await rows(tx, sql`SELECT 1 FROM vidlash.lesson_jobs
          WHERE owner=${owner} AND parent_id=${lookupId(id)}::uuid AND state IN ('queued','running')
          AND ((job->>'captionOnly')::boolean IS TRUE OR (job->>'visualOnly')::boolean IS TRUE) LIMIT 1`);
        if (children.length) throw new LessonError(lessonIssues.inUse, 409);
      }
      if (row.state === "queued") await this.refund(tx, row);
      // Retain only the owner/id receipt until the original seven-day expiry.
      // Refunded cancellations and failed ideas may still be submitted afresh.
      if (row.charge && (row.state === "done" || row.state === "running")) {
        await tx.execute(sql`UPDATE vidlash.lesson_jobs SET job='{}'::jsonb,request_hash='',parent=NULL,
          parent_id=NULL,attempt_id=NULL,charge=NULL,state='done' WHERE owner=${owner} AND id=${row.id}::uuid`);
      } else {
        await tx.execute(sql`DELETE FROM vidlash.lesson_jobs WHERE owner=${owner} AND id=${row.id}::uuid`);
      }
      if (row.attempt_id) await this.queueCleanup(tx, row.attempt_id);
    });
  }

  private async recover(tx: LessonExecutor) {
    await tx.execute(sql`DELETE FROM vidlash.lesson_starts WHERE created_at<=now()-interval '1 hour'`);
    const expired = await rows<JobRow>(tx, sql`SELECT j.* FROM vidlash.lesson_jobs j
      LEFT JOIN vidlash.lesson_attempts a ON a.id=j.attempt_id WHERE j.expires_at<=now()
      AND (j.state!='running' OR a.id IS NULL OR a.lease_until<=now())`);
    for (const row of expired) {
      if (row.state === "queued" || row.state === "running") await this.refund(tx, row);
      await tx.execute(sql`DELETE FROM vidlash.lesson_jobs WHERE owner=${row.owner} AND id=${row.id}::uuid`);
      if (row.attempt_id) await this.queueCleanup(tx, row.attempt_id);
    }
    const stale = await rows<JobRow & { render_started: boolean }>(tx, sql`SELECT j.*,
      (a.launch_pending IS TRUE OR a.sandbox IS NOT NULL) AS render_started FROM vidlash.lesson_jobs j
      LEFT JOIN vidlash.lesson_attempts a ON a.id=j.attempt_id WHERE j.state='running'
      AND (a.id IS NULL OR a.lease_until<=now())`);
    for (const row of stale) {
      if (row.attempt_id) await this.queueCleanup(tx, row.attempt_id);
      const pilot = process.env.VIDLASH_LESSON_WRITER_OWNER?.trim();
      const paidPilot = !!pilot && row.owner === pilot;
      const meteredRender = process.env.VIDLASH_NARRATION_PROVIDER === "fal" && row.render_started;
      const retry = row.attempts < 2 && !paidPilot && !meteredRender && !row.job.narrationReserved;
      delete row.job.narrationReserved;
      Object.assign(row.job, retry
        ? { status: "queued", stage: "Waiting to start", progress: 0 }
        : { status: "failed", stage: "Couldn’t finish", error: lessonIssues.interrupted });
      if (!retry && await this.refund(tx, row)) row.job.refunded = true;
      await tx.execute(sql`UPDATE vidlash.lesson_jobs SET state=${row.job.status},job=${payload(row.job)}::jsonb,
        attempt_id=NULL,parent=CASE WHEN ${retry} THEN parent ELSE NULL END
        WHERE owner=${row.owner} AND id=${row.id}::uuid`);
    }
  }

  async recoverJobs() { await this.locked(tx => this.recover(tx)); }

  private async claimed(tx: LessonExecutor, row: JobRow): Promise<ClaimedLesson> {
    const [attempt] = await rows<AttemptRow>(tx, sql`SELECT * FROM vidlash.lesson_attempts WHERE id=${row.attempt_id}::uuid`);
    let parentManifest: ArtifactManifest | null = null;
    if (row.parent_id) {
      const [parent] = await rows<{ attempt_id: string; manifest: ArtifactManifest }>(tx, sql`
        SELECT j.attempt_id,a.manifest FROM vidlash.lesson_jobs j JOIN vidlash.lesson_attempts a ON a.id=j.attempt_id
        WHERE j.owner=${row.owner} AND j.id=${row.parent_id}::uuid AND j.state='done' AND j.expires_at>now()
          AND a.state='done'`);
      if (parent?.manifest) parentManifest = validateArtifactManifest(parent.attempt_id, parent.manifest);
    }
    return { owner: row.owner, job: structuredClone(row.job), attemptId: row.attempt_id!,
      parentManifest, parentLesson: row.parent, sandbox: attempt.sandbox };
  }

  async claimJob(): Promise<ClaimedLesson | null> {
    return this.locked(async tx => {
      await this.recover(tx);
      // A cancelled or stalled Sandbox holds its slot until confirmed stopped.
      if ((await rows(tx, sql`SELECT 1 FROM vidlash.lesson_attempts WHERE state IN ('running','draining') LIMIT 1`)).length)
        return null;
      const [row] = await rows<JobRow>(tx, sql`SELECT * FROM vidlash.lesson_jobs
        WHERE state='queued' AND expires_at>now() AND attempts<2 ORDER BY created_at,queue_number LIMIT 1`);
      if (!row) return null;
      row.attempt_id = randomUUID();
      row.attempts++;
      row.state = "running";
      Object.assign(row.job, { status: "running", stage: row.job.lesson ? "Preparing scenes" : "Writing the lesson", progress: 5 });
      await tx.execute(sql`INSERT INTO vidlash.lesson_attempts(id,state) VALUES (${row.attempt_id}::uuid,'running')`);
      await tx.execute(sql`UPDATE vidlash.lesson_jobs SET state='running',job=${payload(row.job)}::jsonb,
        attempt_id=${row.attempt_id}::uuid,attempts=attempts+1 WHERE owner=${row.owner} AND id=${row.id}::uuid`);
      return this.claimed(tx, row);
    });
  }

  async loadAttempt(attemptId: string): Promise<ClaimedLesson | null> {
    lessonArtifactPrefix(attemptId);
    return this.locked(async tx => {
      const row = await this.active(tx, attemptId);
      return row ? this.claimed(tx, row) : null;
    });
  }

  async getSandboxHandle(attemptId: string): Promise<SandboxHandle | null> {
    return (await this.getSandboxLaunchState(attemptId))?.sandbox ?? null;
  }

  async getSandboxLaunchState(attemptId: string) {
    lessonArtifactPrefix(attemptId);
    const [attempt] = await rows<Pick<AttemptRow, "sandbox" | "launch_pending">>(this.database(), sql`
      SELECT sandbox,launch_pending FROM vidlash.lesson_attempts WHERE id=${attemptId}::uuid`);
    return attempt ?? null;
  }

  private async active(tx: LessonExecutor, attemptId: string) {
    const [row] = await rows<JobRow>(tx, sql`SELECT j.* FROM vidlash.lesson_jobs j
      JOIN vidlash.lesson_attempts a ON a.id=j.attempt_id
      WHERE a.id=${attemptId}::uuid AND a.state='running' AND a.lease_until>now()
        AND j.state='running' AND j.expires_at>now()`);
    return row;
  }

  async heartbeat(attemptId: string) {
    lessonArtifactPrefix(attemptId);
    const renewed = await rows(this.database(), sql`UPDATE vidlash.lesson_attempts a
      SET lease_until=now()+interval '90 seconds' WHERE a.id=${attemptId}::uuid
      AND a.state='running' AND a.lease_until>now() AND EXISTS (SELECT 1 FROM vidlash.lesson_jobs j
        WHERE j.attempt_id=a.id AND j.state='running' AND j.expires_at>now()) RETURNING a.id`);
    return renewed.length > 0;
  }

  async checkpoint(attemptId: string, patch: Checkpoint) {
    lessonArtifactPrefix(attemptId);
    if ((patch.stage !== undefined && (typeof patch.stage !== "string" || patch.stage.length > 160)) ||
      (patch.progress !== undefined && (!Number.isFinite(patch.progress) || patch.progress < 0 || patch.progress > 99)))
      throw new Error("Invalid lesson checkpoint.");
    return this.locked(async tx => {
      const row = await this.active(tx, attemptId);
      if (!row) return false;
      if (patch.stage !== undefined) row.job.stage = patch.stage;
      if (patch.progress !== undefined) row.job.progress = patch.progress;
      if (patch.lesson !== undefined) row.job.lesson = patch.lesson;
      await tx.execute(sql`UPDATE vidlash.lesson_jobs SET job=${payload(row.job)}::jsonb
        WHERE owner=${row.owner} AND id=${row.id}::uuid`);
      await tx.execute(sql`UPDATE vidlash.lesson_attempts SET lease_until=now()+interval '90 seconds'
        WHERE id=${attemptId}::uuid`);
      return true;
    });
  }

  /** A paid speech reservation prevents replay, without implying a Sandbox exists. */
  async reserveNarration(attemptId: string) {
    lessonArtifactPrefix(attemptId);
    return this.locked(async tx => {
      const row = await this.active(tx, attemptId);
      if (!row || row.job.narrationReserved) return false;
      await tx.execute(sql`UPDATE vidlash.lesson_jobs SET job=job || '{"narrationReserved":true}'::jsonb
        WHERE attempt_id=${attemptId}::uuid`);
      return true;
    });
  }

  /** Call once immediately before creating a Sandbox. Replays must load its saved handle. */
  async beginSandboxLaunch(attemptId: string) {
    lessonArtifactPrefix(attemptId);
    return this.locked(async tx => {
      if (!await this.active(tx, attemptId)) return false;
      const changed = await rows(tx, sql`UPDATE vidlash.lesson_attempts
        SET launch_pending=true,cleanup_after=now()+interval '35 minutes'
        WHERE id=${attemptId}::uuid AND NOT launch_pending AND sandbox IS NULL RETURNING id`);
      return changed.length > 0;
    });
  }

  async setSandboxHandle(attemptId: string, handle: SandboxHandle) {
    lessonArtifactPrefix(attemptId);
    if (![handle.sandboxId, handle.cmdId].every(value => typeof value === "string" && /^[a-zA-Z0-9_-]{1,200}$/.test(value)))
      throw new Error("Invalid lesson Sandbox handle.");
    return this.locked(async tx => {
      const [attempt] = await rows<AttemptRow>(tx, sql`SELECT * FROM vidlash.lesson_attempts WHERE id=${attemptId}::uuid`);
      if (!attempt) return false;
      if (attempt.sandbox && (attempt.sandbox.sandboxId !== handle.sandboxId || attempt.sandbox.cmdId !== handle.cmdId))
        throw new Error("A lesson attempt already owns another Sandbox.");
      // An acknowledgement from an earlier start invocation can arrive after
      // another invocation published this same handle. Never revoke that media.
      if (attempt.state === "done" || attempt.state === "stopped") return false;
      if (!attempt.launch_pending && !attempt.sandbox) throw new Error("Sandbox launch was not reserved.");
      await tx.execute(sql`UPDATE vidlash.lesson_attempts SET sandbox=${payload(handle)}::jsonb,launch_pending=false
        WHERE id=${attemptId}::uuid`);
      const active = !!await this.active(tx, attemptId);
      if (!active) await this.queueCleanup(tx, attemptId);
      return active;
    });
  }

  async completeJob(attemptId: string, artifacts: ArtifactManifest, timeline?: LessonTimeline) {
    const manifest = validateArtifactManifest(attemptId, artifacts);
    return this.locked(async tx => {
      const row = await this.active(tx, attemptId);
      if (!row) return false;
      if (!row.job.lesson) throw new Error("A finished lesson must have its script.");
      if (timeline && (!(timeline.seconds > 0) || !Number.isFinite(timeline.seconds) ||
        timeline.sceneStarts.length !== row.job.lesson.scenes.length ||
        timeline.sceneStarts.some((start, i, all) => !Number.isFinite(start) || start < 0 || start >= timeline.seconds ||
          (i === 0 ? start !== 0 : start <= all[i - 1])))) throw new Error("Invalid lesson timeline.");
      delete row.job.narrationReserved;
      Object.assign(row.job, timeline, { status: "done", stage: "Ready", progress: 100 });
      await tx.execute(sql`UPDATE vidlash.lesson_attempts SET state='done',manifest=${payload(manifest)}::jsonb,
        launch_pending=false WHERE id=${attemptId}::uuid`);
      await tx.execute(sql`UPDATE vidlash.lesson_jobs SET state='done',job=${payload(row.job)}::jsonb,parent=NULL
        WHERE owner=${row.owner} AND id=${row.id}::uuid`);
      return true;
    });
  }

  async failJob(attemptId: string, message: string, { retryable = false } = {}) {
    lessonArtifactPrefix(attemptId);
    return this.locked(async tx => {
      const [row] = await rows<JobRow>(tx, sql`SELECT j.* FROM vidlash.lesson_jobs j
        JOIN vidlash.lesson_attempts a ON a.id=j.attempt_id WHERE a.id=${attemptId}::uuid
          AND a.state='running' AND j.state='running'`);
      if (!row) return false;
      const retry = retryable && row.attempts < 2 && !row.job.narrationReserved;
      delete row.job.narrationReserved;
      Object.assign(row.job, retry ? { status: "queued", stage: "Waiting to start", progress: 0 }
        : { status: "failed", stage: "Couldn’t finish", error: lessonMessage(message, lessonIssues.render) });
      if (!retry && await this.refund(tx, row)) row.job.refunded = true;
      await tx.execute(sql`UPDATE vidlash.lesson_jobs SET state=${row.job.status},job=${payload(row.job)}::jsonb,
        attempt_id=NULL,parent=CASE WHEN ${retry} THEN parent ELSE NULL END
        WHERE owner=${row.owner} AND id=${row.id}::uuid`);
      await this.queueCleanup(tx, attemptId);
      return true;
    });
  }

  async ownedArtifacts(owner: string, id: string) {
    const [row] = await rows<{ job: LessonJob; attempt_id: string; manifest: ArtifactManifest }>(this.database(), sql`
      SELECT j.job,j.attempt_id,a.manifest FROM vidlash.lesson_jobs j JOIN vidlash.lesson_attempts a ON a.id=j.attempt_id
      WHERE j.owner=${owner} AND j.id=${lookupId(id)}::uuid AND j.expires_at>now() AND j.state='done' AND a.state='done'`);
    if (!row?.manifest) throw missing();
    return { job: row.job, manifest: validateArtifactManifest(row.attempt_id, row.manifest) };
  }

  async claimCleanup(): Promise<CleanupTask | null> {
    return this.locked(async tx => {
      const [attempt] = await rows<AttemptRow>(tx, sql`SELECT a.* FROM vidlash.lesson_cleanup c
        JOIN vidlash.lesson_attempts a ON a.id=c.attempt_id
        WHERE c.retry_at<=now() AND (NOT a.launch_pending OR a.sandbox IS NOT NULL OR a.cleanup_after<=now())
          AND NOT EXISTS (SELECT 1 FROM vidlash.lesson_jobs j WHERE j.attempt_id=a.id)
        ORDER BY c.retry_at,a.id LIMIT 1`);
      if (!attempt) return null;
      const claimId = randomUUID();
      await tx.execute(sql`UPDATE vidlash.lesson_cleanup SET claim=${claimId}::uuid,retry_at=now()+interval '90 seconds'
        WHERE attempt_id=${attempt.id}::uuid`);
      return { attemptId: attempt.id, prefix: lessonArtifactPrefix(attempt.id), sandbox: attempt.sandbox,
        claimId, launchPending: attempt.launch_pending, cleanupAfter: new Date(attempt.cleanup_after).toISOString() };
    });
  }

  /** Only acknowledge after the Sandbox stopped AND the whole private prefix was removed. */
  async finishCleanup(attemptId: string, claimId: string, { stopped, error = false }: { stopped: boolean; error?: boolean }) {
    lessonArtifactPrefix(attemptId);
    lessonArtifactPrefix(claimId);
    await this.locked(async tx => {
      const [pending] = await rows<{ failures: number; safe: boolean }>(tx, sql`
        SELECT c.failures,(NOT a.launch_pending OR a.sandbox IS NOT NULL OR a.cleanup_after<=now()) AS safe
        FROM vidlash.lesson_cleanup c JOIN vidlash.lesson_attempts a ON a.id=c.attempt_id
        WHERE c.attempt_id=${attemptId}::uuid AND c.claim=${claimId}::uuid
          AND NOT EXISTS (SELECT 1 FROM vidlash.lesson_jobs j WHERE j.attempt_id=a.id)`);
      if (!pending) return;
      if (stopped && !error && pending.safe) {
        await tx.execute(sql`DELETE FROM vidlash.lesson_cleanup WHERE attempt_id=${attemptId}::uuid AND claim=${claimId}::uuid`);
        await tx.execute(sql`DELETE FROM vidlash.lesson_attempts WHERE id=${attemptId}::uuid`);
      } else {
        const seconds = Math.min(3600, 30 * 2 ** Math.min(pending.failures, 7));
        await tx.execute(sql`UPDATE vidlash.lesson_cleanup SET claim=NULL,failures=failures+1,
          retry_at=now()+${seconds}*interval '1 second' WHERE attempt_id=${attemptId}::uuid AND claim=${claimId}::uuid`);
      }
    });
  }

  async hasClaimableJob() {
    return (await rows(this.database(), sql`SELECT 1 FROM vidlash.lesson_jobs
      WHERE expires_at>now() AND state='queued' AND attempts<2
        AND NOT EXISTS (SELECT 1 FROM vidlash.lesson_attempts WHERE state IN ('running','draining'))
      LIMIT 1`)).length > 0;
  }
}

const backend = new PostgresLessonStore();
export const startIdea = backend.startIdea.bind(backend);
export const enqueuePrepared = backend.enqueuePrepared.bind(backend);
export const getJob = backend.getJob.bind(backend);
export const listJobs = backend.listJobs.bind(backend);
export const setFeedback = backend.setFeedback.bind(backend);
export const deleteJob = backend.deleteJob.bind(backend);
export const claimJob = backend.claimJob.bind(backend);
export const loadAttempt = backend.loadAttempt.bind(backend);
export const getSandboxHandle = backend.getSandboxHandle.bind(backend);
export const getSandboxLaunchState = backend.getSandboxLaunchState.bind(backend);
export const heartbeat = backend.heartbeat.bind(backend);
export const checkpoint = backend.checkpoint.bind(backend);
export const reserveNarration = backend.reserveNarration.bind(backend);
export const beginSandboxLaunch = backend.beginSandboxLaunch.bind(backend);
export const setSandboxHandle = backend.setSandboxHandle.bind(backend);
export const completeJob = backend.completeJob.bind(backend);
export const failJob = backend.failJob.bind(backend);
export const recoverJobs = backend.recoverJobs.bind(backend);
export const claimCleanup = backend.claimCleanup.bind(backend);
export const finishCleanup = backend.finishCleanup.bind(backend);
export const ownedArtifacts = backend.ownedArtifacts.bind(backend);
export const hasClaimableJob = backend.hasClaimableJob.bind(backend);
