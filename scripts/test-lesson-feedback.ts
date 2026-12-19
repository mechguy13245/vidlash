/** Isolated local fixtures only; no accounts, provider calls or live database. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { FEEDBACK, type LessonFeedback } from "../lib/lessons/types";

async function main() {
  const root = await mkdtemp(path.join(tmpdir(), "vidlash-feedback-"));
  const original = { ...process.env };
  Object.assign(process.env, {
    VIDLASH_DATA_DIR: root, VIDLASH_OFFLINE: "1", VIDLASH_AI_LIVE: "0", VIDLASH_AI_MOCK: "1",
    DATABASE_URL: "", VIDLASH_LESSON_MODEL: "off", VIDLASH_CHAT_URL: "", VIDLASH_TRACE_EXPORT: "",
  });
  try {
    const { enqueue, getJob, listJobs, setFeedback, work } = await import("../lib/lessons/jobs");
    const owner = randomUUID(), other = randomUUID(), outsider = randomUUID();
    const request = { id: randomUUID(), prompt: "What makes bread rise?", duration: 30 as const };
    const render: Parameters<typeof work>[0] = async (_, dir, update) => {
      await update("Fixture media", 90);
      for (const file of ["video.mp4", "captions.vtt", "poster.jpg"])
        await writeFile(path.join(dir, file), "fixture media");
    };
    enqueue(owner, request);
    enqueue(other, request);
    for (const feedback of FEEDBACK)
      assert.throws(() => setFeedback(owner, request.id, feedback), { status: 409 });
    await work(render);
    const before = getJob(owner, request.id);
    for (const feedback of FEEDBACK) {
      assert.equal(setFeedback(owner, request.id, feedback), feedback);
      assert.equal(setFeedback(owner, request.id, feedback), feedback);
      assert.equal(getJob(owner, request.id).feedback, feedback);
      assert.equal(listJobs(owner)[0].feedback, feedback);
      assert.throws(() => setFeedback(outsider, request.id, feedback), { status: 404 });
      assert.throws(() => setFeedback(other, request.id, feedback), { status: 409 });
      assert.equal(getJob(other, request.id).feedback, undefined);
      assert.deepEqual(getJob(owner, request.id), { ...before, feedback });
    }
    assert.throws(() => setFeedback(owner, request.id, "private free text" as LessonFeedback), { status: 400 });
    assert.equal(getJob(owner, request.id).feedback, "misleading-visuals");
    const persisted = execFileSync(process.execPath, [
      "--conditions=react-server", "--import", "tsx", "-e",
      "process.stdout.write(JSON.stringify(require('./lib/lessons/jobs.ts').getJob(process.argv[1], process.argv[2]).feedback))",
      owner, request.id,
    ], { encoding: "utf8", timeout: 15_000, stdio: ["ignore", "pipe", "pipe"] });
    assert.equal(JSON.parse(persisted), "misleading-visuals");
    assert.throws(() => setFeedback(outsider, request.id, null), { status: 404 });
    assert.equal(setFeedback(owner, request.id, null), null);
    assert.equal(setFeedback(owner, request.id, null), null);
    assert.deepEqual(getJob(owner, request.id), before);
    // Finish the second owner's fixture before creating one rated job per value.
    await work(render);
    for (const feedback of FEEDBACK) {
      const rated = { ...request, id: randomUUID() };
      enqueue(owner, rated);
      await work(render);
      setFeedback(owner, rated.id, feedback);
    }
    const reportText = execFileSync(process.execPath, ["--import", "tsx", "scripts/library-report.mjs"], {
      encoding: "utf8", timeout: 15_000, stdio: ["ignore", "pipe", "pipe"],
    });
    const report = JSON.parse(reportText).retainedLastSevenDays;
    assert.deepEqual(report.feedback, Object.fromEntries(FEEDBACK.map(value => [value, 1])));
    assert.equal(report.unrated, 2);
    assert.equal(report.ready, FEEDBACK.length + 2);
    for (const privateValue of [owner, other, request.id, request.prompt, before.lesson!.title])
      assert(!reportText.includes(privateValue), "aggregate reports do not expose fixture content or identity");
    console.log("PASS all feedback choices: SQLite persistence/restart, ownership, finished-only gating, replay, changes, clearing, and content-free aggregate counts.");
  } finally {
    for (const key of Object.keys(process.env)) if (!(key in original)) delete process.env[key];
    Object.assign(process.env, original);
    await rm(root, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
