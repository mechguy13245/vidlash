/** Offline integration suite. Run node --conditions=react-server --import tsx scripts/test-lessons.ts */
import { strict as assert } from "node:assert";
import { startCost } from "../lib/billing/pricing";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import fs, { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { mock } from "node:test";
import type { LessonRequest } from "../lib/lessons/author";
import type { Render } from "../lib/lessons/jobs";

const request = (overrides: Partial<LessonRequest> = {}): LessonRequest => ({
  id: randomUUID(),
  prompt: "How do rainbows form?",
  duration: 30,
  ...overrides,
});

const render: Render = async (_, dir, update) => {
  await update("Animating", 50);
  for (const file of ["video.mp4", "captions.vtt", "poster.jpg"]) {
    await writeFile(path.join(dir, file), "0123456789");
  }
};

function runChild(code: string, expected = 0, ...args: string[]) {
  const child = spawnSync(
    process.execPath,
    ["--conditions=react-server", "--import", "tsx", "-e", code, ...args],
    { encoding: "utf8", timeout: 15_000 },
  );
  assert.equal(child.status, expected, child.stderr);
}

// Exit after persisting a progress update and a partial file. No cleanup or
// catch runs, so a fresh process must reclaim this lease and remove its files.
function interruptWorker() {
  runChild(`
    const { work } = require("./lib/lessons/jobs.ts");
    work(async (_, dir, update) => {
      require("node:fs").writeFileSync(require("node:path").join(dir, "partial"), "partial");
      await update("Interrupted", 42);
      process.exit(17);
    });
  `, 17);
}

async function cleanupSuite(root: string, db: DatabaseSync) {
  const { artifactDirectory, deleteJob, enqueue, expireJobs, getJob, listJobs, work } =
    await import("../lib/lessons/jobs");
  const { serveFile } = await import("../lib/lessons/serve");
  const owner = randomUUID(),
    other = randomUUID();
  const video = request();
  enqueue(owner, video);
  enqueue(other, video);
  assert.equal(listJobs(owner)[0].queuePosition, 1);
  assert.equal(listJobs(other)[0].queuePosition, 2);
  assert.equal(listJobs(other).length, 1);
  let lateUpdate: Parameters<Render>[2] | undefined;
  await work(async (...args) => {
    assert.equal(listJobs(owner)[0].queuePosition, undefined);
    assert.equal(listJobs(other)[0].queuePosition, 2);
    lateUpdate = args[2];
    await render(...args);
  });
  assert.equal(listJobs(other)[0].queuePosition, 1);
  await work(render);
  await assert.rejects(lateUpdate!("Too late", 90), /lease expired/);
  const directory = artifactDirectory(owner, video.id);
  const untouched = artifactDirectory(other, video.id);
  const pending = (dir: string) =>
    db.prepare("SELECT * FROM cleanup WHERE token=?").get(path.basename(dir));
  const runningDir = () =>
    path.join(root, String(db.prepare("SELECT token FROM lessons WHERE state='running'").get()!.token));
  const due = () => db.exec("UPDATE cleanup SET retryAt=0");

  // A failed cleanup write must roll back the logical deletion too.
  db.exec(`CREATE TRIGGER block_cleanup BEFORE INSERT ON cleanup BEGIN
    SELECT RAISE(ABORT, 'simulated database failure'); END`);
  await assert.rejects(deleteJob(owner, video.id), /simulated database failure/);
  db.exec("DROP TRIGGER block_cleanup");
  assert.equal(artifactDirectory(owner, video.id), directory);
  assert(existsSync(directory));

  // Crash after committing a deletion and claiming the directory, before rm.
  runChild(`
    require("node:fs/promises").rm = () => process.exit(19);
    require("node:module").syncBuiltinESMExports();
    require("./lib/lessons/jobs.ts").deleteJob(process.argv[1], process.argv[2]);
  `, 19, owner, video.id);
  assert.deepEqual(listJobs(owner), []);
  assert.throws(() => artifactDirectory(owner, video.id), { status: 404 });
  assert(pending(directory)?.claim);
  await expireJobs();
  assert(existsSync(directory));
  due();
  runChild('require("./lib/lessons/worker.ts").watchQueue()');
  assert(!pending(directory) && !existsSync(directory));
  assert(existsSync(untouched));

  // Simulate filesystem failures only for named test directories. A chmod
  // fixture would behave differently under privileged CI users.
  const blocked = new Set<string>();
  const attempts = new Map<string, number>();
  const remove = fs.rm;
  const stub = mock.method(fs, "rm", async (...args: Parameters<typeof remove>) => {
    const dir = String(args[0]);
    attempts.set(dir, (attempts.get(dir) ?? 0) + 1);
    if (blocked.has(dir)) throw new Error("private path " + dir);
    return remove(...args);
  });
  syncBuiltinESMExports();
  const log = console.error;
  const errors: string[] = [];
  console.error = (...args) => errors.push(args.join(" "));
  try {
    // A database outage after rm cannot turn a committed deletion into an
    // API error. A later retry acknowledges the already missing directory.
    const lostAck = enqueue(owner, request());
    await work(render);
    const gone = artifactDirectory(owner, lostAck.id);
    db.exec(`CREATE TRIGGER block_ack BEFORE DELETE ON cleanup BEGIN
      SELECT RAISE(ABORT, 'simulated acknowledgement failure'); END`);
    await deleteJob(owner, lostAck.id);
    db.exec("DROP TRIGGER block_ack");
    assert(!existsSync(gone) && pending(gone));
    due();
    await expireJobs();
    assert(!pending(gone));

    enqueue(owner, video);
    await work(render);
    const deleted = artifactDirectory(owner, video.id);
    blocked.add(deleted);
    await deleteJob(owner, video.id);
    assert.throws(() => getJob(owner, video.id), { status: 404 });
    assert.equal(pending(deleted)?.failures, 1);
    assert(Number(pending(deleted)?.retryAt) > Date.now());
    await expireJobs();
    assert.equal(attempts.get(deleted), 1);
    // Five simultaneous sweeps must claim this directory only once.
    db.exec("UPDATE cleanup SET retryAt=0, failures=12");
    const before = Date.now();
    await Promise.all(Array.from({ length: 5 }, expireJobs));
    assert.equal(attempts.get(deleted), 2);
    const retryAt = Number(pending(deleted)?.retryAt);
    assert(retryAt >= before + 3600_000 && retryAt <= Date.now() + 3600_000);

    // Reuse the same public ID. A failed removal of the first attempt must
    // neither fail its replacement nor remove another library's video.
    enqueue(owner, video);
    interruptWorker();
    const stale = runningDir();
    blocked.add(stale);
    db.exec("UPDATE lessons SET heartbeat=0 WHERE state='running'");
    await work(render);
    const replacement = artifactDirectory(owner, video.id);
    assert(pending(stale) && existsSync(stale));

    const cancelled = enqueue(owner, request());
    interruptWorker();
    const draining = runningDir();
    blocked.add(draining);
    await deleteJob(owner, cancelled.id, { cancel: true });
    assert.throws(() => getJob(owner, cancelled.id), { status: 404 });
    db.exec("UPDATE draining SET heartbeat=0");
    await expireJobs();
    assert(pending(draining) && existsSync(draining));
    assert.equal(db.prepare("SELECT 1 FROM draining").get(), undefined);

    const broken = enqueue(owner, request());
    let failed = "";
    await work(async (_, dir) => {
      failed = dir;
      blocked.add(dir);
      throw new Error("simulated encoder failure");
    });
    assert.equal(getJob(owner, broken.id).status, "failed");
    await deleteJob(owner, broken.id);
    assert(pending(failed) && existsSync(failed));

    // A job that crosses its retention boundary while running disappears
    // from readers immediately, but the sweep must leave its live lease alone.
    const old = enqueue(owner, request());
    let expired = "";
    await work(async (...args) => {
      expired = args[1];
      db.prepare("UPDATE lessons SET created=0 WHERE id=?").run(old.id);
      await expireJobs();
      await render(...args);
    });
    assert.throws(() => getJob(owner, old.id), { status: 404 });
    assert.equal(db.prepare("SELECT state FROM lessons WHERE id=?").get(old.id)?.state, "done");
    blocked.add(expired);
    await expireJobs();
    assert(pending(expired) && existsSync(expired));

    // Even a malformed cleanup record must never remove a working video or
    // an unrelated directory. A bad record cannot block the rest of a batch.
    const keep = path.join(root, "unrelated");
    await mkdir(keep);
    for (const dir of [keep, untouched]) {
      db.prepare("INSERT INTO cleanup(token,retryAt) VALUES(?,0)").run(path.basename(dir));
    }
    const retired = [...blocked];
    blocked.clear();
    due();
    await expireJobs();
    for (const dir of retired) assert(!pending(dir) && !existsSync(dir));
    for (const dir of [keep, untouched]) {
      assert(existsSync(dir) && pending(dir));
      db.prepare("DELETE FROM cleanup WHERE token=?").run(path.basename(dir));
    }
    assert.equal(artifactDirectory(owner, video.id), replacement);
    assert.equal(artifactDirectory(other, video.id), untouched);
    for (const dir of [replacement, untouched]) {
      const download = await serveFile(new Request("http://localhost/?download=1"), dir, "video.mp4", "Test");
      assert.equal(download.status, 200);
      assert.equal(await download.text(), "0123456789");
    }
    assert(errors.some((line) => line.includes("cleanup deferred")));
    for (const detail of [root, owner, video.id, broken.id, "simulated encoder failure"]) {
      assert(!errors.join(" ").includes(detail));
    }
  } finally {
    console.error = log;
    stub.mock.restore();
    syncBuiltinESMExports();
  }

  // Absence is success after a crash between rm and its acknowledgement.
  for (let i = 0; i < 17; i++) {
    db.prepare("INSERT INTO cleanup(token,retryAt) VALUES(?,0)").run(randomUUID());
  }
  await expireJobs();
  assert.equal(db.prepare("SELECT count(*) n FROM cleanup").get()?.n, 1);
  await expireJobs();
  assert.equal(db.prepare("SELECT 1 FROM cleanup").get(), undefined);
  console.log("PASS transactional media cleanup, restart, disk errors, bounded retries and concurrent sweeps");
}

async function suite(root: string) {
  process.env.VIDLASH_DATA_DIR = root;
  process.env.VIDLASH_OFFLINE = "1";
  process.env.DATABASE_URL = "";
  process.env.VIDLASH_LESSON_MODEL = "off";
  process.env.VIDLASH_CHAT_URL = "";
  process.env.VIDLASH_TRACE_EXPORT = "";
  const { LessonError, RequestBody } = await import("../lib/lessons/author");
  const {
    artifactDirectory,
    deleteJob,
    enqueue,
    expireJobs,
    getJob,
    listJobs,
    startIdea,
    needsWorker,
    work,
    setFeedback,
  } = await import("../lib/lessons/jobs");
  const { serveFile } = await import("../lib/lessons/serve");
  const status = (code: number) => (e: unknown) => e instanceof LessonError && e.status === code;
  const alice = randomUUID(),
    bob = randomUUID();
  assert.deepEqual(listJobs(alice), []);
  const db = new DatabaseSync(path.join(root, "lessons.db"));
  try {
    const { store } = await import("../lib/server/store");
    const payer = randomUUID();
    const idea = request();
    await Promise.all([startIdea(payer, idea), startIdea(payer, idea)]);
    assert.equal(await store.balance(payer), 0);
    await assert.rejects(startIdea(payer, request()), status(402));
    assert.equal(listJobs(payer).length, 1);
    await assert.rejects(startIdea(payer, { ...idea, duration: 60 }), status(409));
    const failedRefund = mock.method(store, "addLedger", async () => { throw new Error("test refund outage"); });
    const muted = mock.method(console, "error", () => {});
    await work(async () => { throw new LessonError("simulated render failure"); });
    muted.mock.restore();
    failedRefund.mock.restore();
    assert.equal(getJob(payer, idea.id).status, "failed");
    assert.equal(await store.balance(payer), 0);
    await deleteJob(payer, idea.id);
    await expireJobs();
    assert.equal(await store.balance(payer), 30);
    await startIdea(payer, idea);
    assert.equal(await store.balance(payer), 0, "deleting and reusing a job ID still incurs a fresh charge");
    await deleteJob(payer, idea.id, { cancel: true });
    assert.equal(await store.balance(payer), 30);
    const spend = store.spend.bind(store);
    const lostDebit = mock.method(store, "spend", async (...args: Parameters<typeof spend>) => {
      await spend(...args);
      throw new Error("Interrupted");
    });
    await assert.rejects(startIdea(payer, idea), /Interrupted/);
    lostDebit.mock.restore();
    assert.equal(needsWorker(), false);
    assert.equal(listJobs(payer).length, 0);
    db.prepare("UPDATE lessons SET created=0 WHERE owner=?").run(payer);
    await expireJobs();
    assert.equal(await store.balance(payer), 30, "abandoned holds must be refunded");
    db.prepare("DELETE FROM starts WHERE owner=?").run(payer);
    const completed = request();
    await startIdea(payer, { ...completed, id: completed.id.toUpperCase() });
    await work(render);
    assert.equal(getJob(payer, completed.id.toUpperCase()).status, "done");
    await deleteJob(payer, completed.id.toUpperCase());
    await assert.rejects(startIdea(payer, completed), status(409));
    assert.deepEqual(listJobs(payer), []);
    assert.equal(await store.balance(payer), 0);
    // Only a caption-style-only version gets the lower start price.
    assert.equal(startCost(true), 5);
    assert.equal(startCost(false), 30);
    assert.equal(startCost(undefined), 30);
    console.log("PASS idea billing, interrupted starts, credits on failure, recovery, cancellation and replay");
    const original = request({ captionStyle: "marker" });
    assert.equal(RequestBody.safeParse({ ...original, captionStyle: "invalid" }).success, false);
    assert.equal(RequestBody.safeParse({ ...original, captionOnly: true }).success, false);
    const queued = enqueue(alice, original);
    assert.equal(queued.status, "queued");
    assert.equal(queued.captionStyle, "marker");
    assert.throws(() => setFeedback(alice, original.id, "helpful"), status(409));
    assert.deepEqual(enqueue(alice, original), getJob(alice, original.id));
    assert.throws(() => enqueue(alice, { ...original, duration: 60 }), status(409));
    assert.throws(() => enqueue(alice, { ...original, captionStyle: "classic" }), status(409));
    assert.throws(() => artifactDirectory(alice, original.id), status(404));
    assert.throws(() => enqueue(alice, request({ parentId: original.id })), status(409));
    assert.throws(() => enqueue(bob, request({ parentId: original.id })), status(404));
    assert.throws(() => getJob(bob, original.id), status(404));
    await assert.rejects(deleteJob(bob, original.id), status(404));
    assert.deepEqual(listJobs(bob), []);
    const progress: number[] = [];
    assert.equal(
      await work(render, (job) => {
        progress.push(job.progress);
      }),
      true,
    );
    assert.deepEqual(progress, [25, 50]);
    const done = getJob(alice, original.id);
    assert.equal(done.status, "done");
    assert.equal(done.progress, 100);
    assert.deepEqual(enqueue(alice, original), done);
    assert.equal(needsWorker(), false);
    assert.throws(() => artifactDirectory(bob, original.id), status(404));
    const parentDir = artifactDirectory(alice, original.id);
    assert.equal(path.dirname(parentDir), root);
    assert.equal(
      await readFile(path.join(parentDir, "transcript.txt"), "utf8"),
      done.lesson!.scenes.map((scene) => scene.narration).join("\n\n") + "\n",
    );

    const file = (name: string, method = "GET", range?: string) =>
      serveFile(
        new Request("http://localhost/video?download=1", { method, headers: range ? { range } : {} }),
        parentDir,
        name,
        "Double rainbow?",
      );
    for (const [range, body] of [
      ["bytes=0-2", "012"],
      ["bytes=7-", "789"],
      ["bytes=-2", "89"],
      ["bytes=9-99", "9"],
    ]) {
      const response = await file("video.mp4", "GET", range);
      assert.equal(response.status, 206);
      assert.equal(await response.text(), body);
    }
    const head = await file("video.mp4", "HEAD");
    assert.equal(head.body, null);
    assert.equal(head.headers.get("Content-Length"), "10");
    assert.equal(head.headers.get("Content-Type"), "video/mp4");
    assert.equal(head.headers.get("Cache-Control"), "private, no-store");
    assert.match(head.headers.get("Content-Disposition")!, /double-rainbow\.mp4/);
    for (const range of ["bytes=10-", "bytes=8-2", "bytes=1-2,4-5", "bytes=-0"]) {
      const response = await file("video.mp4", "GET", range);
      assert.equal(response.status, 416);
      assert.equal(response.headers.get("Content-Range"), "bytes */10");
    }
    await assert.rejects(file("../lessons.db"), status(404));
    await assert.rejects(file(".voice"), status(404));

    // The same public request ID is independent in a separate library.
    enqueue(bob, { ...original, prompt: "What makes bread rise?" });
    await work(render);
    assert.notEqual(artifactDirectory(bob, original.id), parentDir);
    const edit = request({ parentId: original.id, prompt: "Make it longer", duration: 60 });
    enqueue(alice, edit);
    let inherited: string | undefined;
    await work(async (...args) => {
      inherited = args[4];
      assert.equal(args[5], "marker");
      await render(...args);
    });
    assert.equal(inherited, parentDir);
    assert.equal(getJob(alice, edit.id).status, "done");
    assert.deepEqual(
      listJobs(alice).map((j) => j.id),
      [edit.id, original.id],
    );
    const captions = request({
      parentId: edit.id, captionOnly: true, captionStyle: "classic", prompt: "Change caption style",
    });
    assert.equal(RequestBody.safeParse({ ...captions, notes: "Changed words" }).success, false);
    const copy = enqueue(alice, RequestBody.parse(captions));
    const source = getJob(alice, edit.id);
    assert.equal(copy.duration, source.duration);
    assert.deepEqual(copy.lesson, source.lesson);
    assert.equal(source.captionStyle, "marker");
    await work(async (...args) => {
      assert.equal(args[4], artifactDirectory(alice, edit.id));
      assert.equal(args[5], "classic");
      assert.equal(args[6], true);
      await render(...args);
    });
    assert.equal(getJob(alice, captions.id).status, "done");
    await deleteJob(alice, captions.id);
    const missing = enqueue(alice, request({ ...captions, id: randomUUID(), parentId: original.id }));
    await assert.rejects(deleteJob(alice, original.id), status(409));
    await work(async (...args) => {
      await assert.rejects(deleteJob(alice, original.id), status(409));
      await render(...args);
    });
    await deleteJob(alice, original.id);
    assert.equal(getJob(alice, missing.id).status, "done");
    await deleteJob(alice, missing.id);
    assert.equal(existsSync(parentDir), false);
    assert.throws(() => getJob(alice, original.id), status(404));
    assert.equal(getJob(bob, original.id).status, "done");
    const editDir = artifactDirectory(alice, edit.id);
    db.prepare("UPDATE lessons SET created=? WHERE id=?").run(Date.now() - 8 * 86400_000, edit.id);
    assert.deepEqual(listJobs(alice), []);
    assert.throws(() => artifactDirectory(alice, edit.id), status(404));
    await expireJobs();
    assert.equal(existsSync(editDir), false);
    assert.equal(db.prepare("SELECT 1 FROM lessons WHERE id=?").get(edit.id), undefined);
    console.log("PASS ownership, idempotency, revisions, downloads, deletion and expiration");

    const interrupted = enqueue(alice, request());
    assert.equal(interrupted.captionStyle, "pop");
    const expireLease = () =>
      db.prepare("UPDATE lessons SET heartbeat=? WHERE state='running'").run(Date.now() - 120_000);
    interruptWorker();
    const job = getJob(alice, interrupted.id);
    assert.equal(job.status, "running");
    assert.equal(job.progress, 42);
    assert.equal(needsWorker(), false);
    const token = db.prepare("SELECT token FROM lessons WHERE id=?").get(interrupted.id)!.token;
    const partial = path.join(root, String(token));
    assert.equal(existsSync(path.join(partial, "partial")), true);
    await assert.rejects(deleteJob(alice, interrupted.id), status(409));
    assert.equal(await work(render), false);
    expireLease();
    assert.equal(needsWorker(), true);
    assert.equal(await work(render), true);
    assert.equal(existsSync(partial), false);
    assert.notEqual(artifactDirectory(alice, interrupted.id), partial);

    const twice = enqueue(alice, request());
    for (let attempt = 0; attempt < 2; attempt++) {
      interruptWorker();
      expireLease();
    }
    let rerenders = 0;
    await work(async () => {
      rerenders++;
    });
    assert.equal(rerenders, 0);
    assert.equal(getJob(alice, twice.id).status, "failed");
    assert.throws(() => artifactDirectory(alice, twice.id), status(404));
    assert.equal(needsWorker(), false);

    const cancel = (owner: string, id: string) => deleteJob(owner, id, { cancel: true });
    await assert.rejects(cancel(alice, twice.id), status(409));
    await assert.rejects(cancel(alice, interrupted.id), status(409));
    assert(existsSync(artifactDirectory(alice, interrupted.id)));
    const waiting = enqueue(alice, request());
    await assert.rejects(cancel(bob, waiting.id), status(404));
    await cancel(alice, waiting.id);
    await assert.rejects(cancel(alice, waiting.id), status(404));
    assert.equal(await work(render), false);

    // Pause between the last progress update and publication. Even a renderer
    // ignoring cancellation and returning valid files cannot publish them.
    const requestToCancel = request();
    enqueue(alice, requestToCancel);
    const started = Promise.withResolvers<string>();
    const resume = Promise.withResolvers<void>();
    let staleUpdateRejected = false;
    const pendingRender = work(async (...args) => {
      await render(...args);
      started.resolve(args[1]);
      await resume.promise;
      try {
        await args[2]("Late progress", 95);
      } catch {
        staleUpdateRejected = true;
      }
      await mkdir(args[1], { recursive: true });
      await render(args[0], args[1], async () => {}, args[3]);
    });
    const runningDir = await Promise.race([
      started.promise,
      pendingRender.then(() => {
        throw new Error("Renderer did not start");
      }),
    ]);
    try {
      await assert.rejects(cancel(bob, requestToCancel.id), status(404));
      await assert.rejects(deleteJob(alice, requestToCancel.id), status(409));
      await cancel(alice, requestToCancel.id);
      assert(!existsSync(runningDir));
      assert.throws(() => getJob(alice, requestToCancel.id), status(404));
      assert.throws(() => artifactDirectory(alice, requestToCancel.id), status(404));
      assert(!listJobs(alice).some((j) => j.id === requestToCancel.id));
      enqueue(alice, requestToCancel);
      await expireJobs();
      assert.equal(await work(render), false);
    } finally {
      resume.resolve();
      await pendingRender;
    }
    assert(staleUpdateRejected);
    assert(!existsSync(runningDir));
    assert.equal(getJob(alice, requestToCancel.id).status, "queued");
    assert.equal(await work(render), true);
    assert.notEqual(artifactDirectory(alice, requestToCancel.id), runningDir);

    // A process that died before receiving cancellation cannot hold the slot
    // forever. A different worker can resume once its heartbeat expires.
    const abandoned = enqueue(alice, request());
    interruptWorker();
    await cancel(alice, abandoned.id);
    const next = enqueue(bob, request());
    assert.equal(await work(render), false);
    assert.equal(db.prepare("UPDATE draining SET heartbeat=?").run(Date.now() - 120_000).changes, 1);
    await expireJobs();
    assert.equal(db.prepare("SELECT 1 FROM draining").get(), undefined);
    assert.equal(await work(render), true);
    assert.equal(getJob(bob, next.id).status, "done");
    console.log("PASS queued and running cancellation, artifact cleanup, publication races and restart");

    // The worker swallows renderer exceptions. Check persisted failures,
    // cleanup and public error redaction outside the injected renderer.
    const log = console.error;
    const errors: string[] = [];
    try {
      console.error = (...args) => {
        errors.push(args.join(" "));
      };
      // A paused worker resumes after a second worker reclaimed its job.
      // Its progress and error must never replace the new worker's success.
      const paused = enqueue(alice, request());
      let oldDir = "",
        reclaimed = false,
        rejected = false;
      await work(async (_, dir, update) => {
        oldDir = dir;
        expireLease();
        reclaimed = await work(render);
        try {
          await update("Stale progress", 95);
        } catch {
          rejected = true;
        }
        throw new Error("sensitive detail");
      });
      assert(reclaimed && rejected);
      assert.equal(existsSync(oldDir), false);
      assert.equal(getJob(alice, paused.id).progress, 100);
      assert.notEqual(artifactDirectory(alice, paused.id), oldDir);
      for (const kind of ["throw", "empty", "missing"]) {
        const bad = enqueue(alice, request());
        let temp = "";
        await work(async (...args) => {
          temp = args[1];
          if (kind === "throw") throw new Error("sensitive detail");
          if (kind === "empty") {
            await render(...args);
            await writeFile(path.join(temp, "video.mp4"), "");
          }
        });
        assert(temp);
        assert.equal(existsSync(temp), false);
        const failed = getJob(alice, bad.id);
        assert.equal(failed.status, "failed");
        assert(failed.error && !failed.error.includes("sensitive detail"));
        assert.throws(() => artifactDirectory(alice, bad.id), status(404));
        await deleteJob(alice, bad.id);
      }
      assert(!errors.join(" ").includes("sensitive detail"));
    } finally {
      console.error = log;
    }
    console.log("PASS interrupted workers, live leases, retry exhaustion and render failures");

    await cleanupSuite(root, db);

    // Move historical starts outside the one-hour window, without deleting
    // them. Enqueue's own pruning must admit exactly 120 more starts.
    db.prepare("UPDATE starts SET created=?").run(Date.now() - 3601_000);
    const owners = Array.from({ length: 4 }, () => randomUUID());
    const order: string[] = [],
      seen: string[] = [];
    const directories = new Set<string>();
    for (let batch = 0; batch < 10; batch++) {
      for (let n = 0; n < 10; n++) {
        const owner = owners[(batch * 10 + n) % 4];
        const body = request({ notes: "Here is lesson " + (batch * 10 + n) + "." });
        order.push(body.notes!);
        enqueue(owner, body);
        enqueue(owner, body);
      }
      assert.throws(() => enqueue(alice, request()), status(429));
      for (let n = 0; n < 10; n++) {
        const results = await Promise.all(
          Array.from({ length: 5 }, () =>
            work(async (...args) => {
              seen.push(args[0].scenes[0].narration);
              directories.add(args[1]);
              await render(...args);
            }),
          ),
        );
        assert.equal(results.filter(Boolean).length, 1);
      }
      assert.equal(needsWorker(), false);
    }
    assert.deepEqual(seen, order);
    assert.equal(directories.size, 100);
    for (const owner of owners) {
      const library = listJobs(owner);
      assert.equal(library.length, 25);
      assert(library.every((job) => job.status === "done" && job.progress === 100));
      const pending = Array.from({ length: 3 }, () => enqueue(owner, request()));
      assert.throws(() => enqueue(owner, request()), status(429));
      for (const job of pending) await deleteJob(owner, job.id);
      for (let i = 0; i < 2; i++) await deleteJob(owner, enqueue(owner, request()).id);
      assert.throws(() => enqueue(owner, request()), status(429));
    }
    assert.throws(() => enqueue(bob, request()), status(429));
    assert.equal(await work(render), false);
    db.prepare("UPDATE starts SET created=?").run(Date.now() - 3601_000);
    assert.equal(enqueue(bob, request()).status, "queued");
    console.log("PASS 100 FIFO jobs, 500 competing claims, per-library and global queue and hourly limits");
  } finally {
    db.close();
  }
}

async function main() {
  const root = await mkdtemp(path.join(tmpdir(), "vidlash-jobs-"));
  try {
    await suite(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
