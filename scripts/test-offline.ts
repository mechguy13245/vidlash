/** Verify that fake keys plus live flags cannot defeat the offline switch. */
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { mock } from "node:test";
import { z } from "zod";
import { lessonIssues } from "../lib/lessons/messages";
import { checkSharedProject } from "./test-shared-project";

async function main() {
  await checkSharedProject();
  // The job store below must never open this checkout's own library.
  const data = await mkdtemp(path.join(tmpdir(), "vidlash-offline-"));
  try {
    await offline(data);
  } finally {
    await rm(data, { recursive: true, force: true });
  }
}

async function offline(data: string) {
  Object.assign(process.env, {
    VIDLASH_DATA_DIR: data,
    VIDLASH_TRACE_EXPORT: "",
    VIDLASH_OFFLINE: "1",
    VIDLASH_AI_LIVE: "1",
    VIDLASH_MEDIA_LIVE: "1",
    DATABASE_URL: "postgres://unused.invalid/test",
    ANTHROPIC_API_KEY: "unused",
    ELEVENLABS_API_KEY: "unused",
    FAL_KEY: "unused",
    CLOUDINARY_CLOUD_NAME: "unused",
    CLOUDINARY_API_KEY: "unused",
    CLOUDINARY_API_SECRET: "unused",
    VERCEL_TOKEN: "unused",
    BLOB_READ_WRITE_TOKEN: "unused",
    VIDLASH_CHAT_MODEL: "unused",
    VIDLASH_CHAT_URL: "https://unused.invalid/chat",
    VIDLASH_LESSON_MODEL: "off",
  });
  const attempted = mock.method(globalThis, "fetch", async () => {
    throw new Error("Network attempt intercepted");
  });
  await assert.rejects(fetch("https://unused.invalid"), /intercepted/);
  attempted.mock.resetCalls();
  const ai = await import("../lib/ai/claude");
  const { usingMemoryStore } = await import("../lib/server/store");
  const { hasElevenLabs, synthesize } = await import("../lib/media/tts");
  const { hasFal, falSubmit } = await import("../lib/media/fal");
  const { sandboxAvailable, startSandboxRender, readPrivateBlob } = await import("../lib/media/render");
  const { uploadToCloudinary } = await import("../lib/media/storage");
  const { canGenerate, writeLesson, LessonError, parseLesson } = await import("../lib/lessons/author");
  const { sampleLesson } = await import("../lib/lessons/samples");
  const { serveFile } = await import("../lib/lessons/serve");
  assert(usingMemoryStore());
  assert(ai.isMockAI());
  assert(!hasElevenLabs() && !hasFal() && !sandboxAvailable() && !canGenerate());
  await assert.rejects(falSubmit("image", {}), /disabled/);
  await assert.rejects(startSandboxRender({ scenes: [], captionStyle: "pop" }, "test.mp4"), /disabled/);
  await assert.rejects(readPrivateBlob("https://unused.invalid"), /disabled/);
  assert.equal((await synthesize("Only local timing.", { voiceId: "voice", speed: 1 })).audioDataUri, null);
  assert.equal(
    await uploadToCloudinary("local", { folder: "local", publicId: "test", resourceType: "image" }),
    "local",
  );
  const demo = await ai.structured({
    stage: "grounding",
    system: ["test"],
    user: "demo",
    schema: z.object({ ok: z.boolean() }),
    mock: () => ({ ok: true }),
  });
  assert.equal(demo.ok, true);
  const response = await ai.researchWithWebSearch({
    system: "test",
    user: "test",
    maxSearches: 1,
    mock: () => ({ notes: "test", urls: [] }),
  });
  assert.deepEqual(response.urls, []);
  const req = { id: crypto.randomUUID(), prompt: "What makes bread rise?", duration: 30 as const };
  const example = await writeLesson(req);
  assert.deepEqual(example, sampleLesson(3, 30));
  assert(example.sources[0].startsWith("https://"));
  const changes = example.scenes.map((s) => s.narration);
  changes[1] = "Yeast cells feed on sugars in the dough.";
  const updated = await writeLesson({ ...req, notes: changes.join("\n") }, example);
  assert.equal(updated.scenes[1].narration, changes[1]);
  assert.deepEqual(updated.scenes[2], example.scenes[2]);
  await assert.rejects(writeLesson({ ...req, prompt: "What causes a double rainbow?" }), LessonError);
  await assert.rejects(writeLesson({ ...req, prompt: "Rewrite scene 17" }, example), LessonError);
  await assert.rejects(writeLesson({ ...req, notes: "[[rate 600]] Speech control" }), LessonError);
  await assert.rejects(serveFile(new Request("http://localhost"), ".", "../.env", "test"), LessonError);
  assert.throws(() => parseLesson('{"title":"Only title"}'));
  await assert.rejects(
    writeLesson({ ...req, prompt: "Include exactly two diagrams and exactly three distinct diagrams." }),
    /counts conflict/,
  );
  await assert.rejects(
    writeLesson({ ...req, prompt: "Show at least two worked examples and use no worked examples." }),
    /counts conflict/,
  );
  await assert.rejects(
    writeLesson({ ...req, prompt: "Explain the sum of exactly two apples and exactly four apples." }),
    /unavailable/,
  );
  await assert.rejects(
    writeLesson({ ...req, prompt: "Explain rainbows in 3 steps and in 5 steps." }),
    /counts conflict/,
  );
  const shorter = await writeLesson({ ...req, prompt: "Make it shorter" }, example);
  await assert.rejects(writeLesson({ ...req, prompt: "Make it shorter" }, shorter), /shortest length/);

  // A failed idea says its credits came back only when its own charge was refunded.
  const jobs = await import("../lib/lessons/jobs");
  const { store } = await import("../lib/server/store");
  const failing = async () => { throw new LessonError(lessonIssues.render); };
  const owner = crypto.randomUUID(), other = crypto.randomUUID();
  const charged = { ...req, id: crypto.randomUUID() };
  assert.equal((await jobs.startIdea(owner, charged)).refunded, undefined);
  assert.equal(await store.balance(owner), 0);
  assert(await jobs.work(failing));
  const failed = jobs.getJob(owner, charged.id);
  assert.equal(failed.status, "failed");
  assert.equal(failed.refunded, true);
  assert.equal(jobs.listJobs(owner)[0].refunded, true);
  assert.equal(await store.balance(owner), 30);
  assert.throws(() => jobs.getJob(other, charged.id), /not found/);
  assert.deepEqual(jobs.listJobs(other), []);
  // Fixtures and already-billed Studio renders carry no charge of their own.
  const unpaid = { ...req, id: crypto.randomUUID() };
  jobs.enqueue(owner, unpaid);
  assert(await jobs.work(failing));
  assert.equal(jobs.getJob(owner, unpaid.id).status, "failed");
  assert.equal(jobs.getJob(owner, unpaid.id).refunded, undefined);
  assert.equal(await store.balance(owner), 30);
  // A finished video never carries the flag.
  const finished = { ...req, id: crypto.randomUUID() };
  await jobs.startIdea(owner, finished);
  assert(await jobs.work(async (_lesson, dir) => {
    for (const file of ["video.mp4", "captions.vtt", "poster.jpg"]) await writeFile(path.join(dir, file), "0123456789");
  }));
  assert.equal(jobs.getJob(owner, finished.id).status, "done");
  assert.equal(jobs.getJob(owner, finished.id).refunded, undefined);
  assert.equal(await store.balance(owner), 0);
  assert.equal(attempted.mock.callCount(), 0);
  attempted.mock.restore();
  process.env.VIDLASH_LESSON_MODEL = "test";
  process.env.VIDLASH_CHAT_URL = "http://127.0.0.1:9876/v1/chat/completions";
  const replies = [
    JSON.stringify({
      heading: "One wheel",
      narration: "The wheel rotates around a fixed axle.",
      visual: "flow|Axle|Wheel",
    }),
    "I do not have access to the image in your room.",
  ];
  const endpoint = mock.method(globalThis, "fetch", async (url: URL, options: RequestInit) => {
    assert.equal(url.href, process.env.VIDLASH_CHAT_URL);
    assert.equal(options.redirect, "error");
    assert.equal(new Headers(options.headers).get("authorization"), null);
    return Response.json({ choices: [{ message: { content: replies.shift() } }] });
  });
  const one = await writeLesson({ ...req, prompt: "A wheel", notes: "The wheel turns." });
  const version = await writeLesson({ ...req, prompt: "Explain the first scene more clearly." }, one);
  assert.equal(version.scenes.length, 1);
  assert.match(version.scenes[0].narration, /fixed axle/);
  await assert.rejects(writeLesson({ ...req, prompt: "Describe the sticker on my wall." }), /Please give/);
  assert.equal(endpoint.mock.callCount(), 2);
  const related = { ...req, prompt: "Tell me how the Moon changes from a crescent to a full Moon." };
  const exact = await writeLesson({ ...req, prompt: "What causes the phases of the Moon?" });
  assert.equal(exact.mode, "reference");
  replies.push("MATCH");
  const match = await writeLesson(related);
  assert.deepEqual(match, { ...exact, matched: true });
  replies.push("CUSTOM", "CLARIFY");
  // A clarification about material the person mentioned asks for that material.
  await assert.rejects(
    writeLesson({ ...related, prompt: related.prompt + " Use the photo on my desk." }),
    { message: lessonIssues.material },
  );
  assert.equal(endpoint.mock.callCount(), 5);
  const answer = JSON.stringify({ title: exact.title, scenes: exact.scenes });
  const content = exact.scenes.map((s) => s.narration).join(" ");
  for (const verdict of ["CUSTOM", "unrecognized", "RELATED"]) {
    const start = endpoint.mock.callCount();
    replies.push(verdict, content, answer);
    const generated = await writeLesson(related);
    assert.equal(generated.mode, "generated");
    assert.deepEqual(generated.sources, verdict === "RELATED" ? exact.sources : []);
    assert.equal(endpoint.mock.callCount() - start, 3);
    for (const call of endpoint.mock.calls.slice(start + 1)) {
      const system = JSON.parse(String(call.arguments[1]?.body)).messages[0].content;
      assert.equal(system.includes("Optional background."), verdict === "RELATED");
    }
  }
  assert.deepEqual(replies, []);
  endpoint.mock.restore();
  console.log(
    "PASS offline provider guards, memory store, refund flags, fallback handling, scripts, revisions and restricted file list. Zero fetch attempts.",
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
