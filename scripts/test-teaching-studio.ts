import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mock } from "node:test";
import type { AssetsRunInput, AssetsRunOutput, ScriptRunInput, ScriptRunOutput, VideoRunInput } from "@/lib/inngest/functions";
import type { RunKind } from "@/lib/server/store";
import type { TeachingLessonQueue } from "@/lib/server/teaching-studio";
import type { LessonJob } from "@/lib/lessons/types";
import type { Character } from "@/lib/canvas/types";
import { voiceFor } from "@/lib/canvas/assets";

async function main() {
  Object.assign(process.env, { VIDLASH_OFFLINE: "1", DATABASE_URL: "", VIDLASH_AI_MOCK: "0", VIDLASH_LESSON_MODEL: "hosted" });
  const { store, usingMemoryStore } = await import("@/lib/server/store");
  assert(usingMemoryStore());
  const globals = globalThis as typeof globalThis & { vidlashMemory?: boolean };
  // Use the real in-memory ledger/project store while exercising connected
  // submission gates. The queue port below stands in for the remote renderer.
  globals.vidlashMemory = false;
  Object.assign(process.env, {
    VERCEL_ENV: "preview", VIDLASH_OFFLINE: "0", VIDLASH_STUDIO_ENGINE: "teaching", VIDLASH_AI_LIVE: "1",
    VIDLASH_MEDIA_LIVE: "0", ANTHROPIC_API_KEY: "writer-fixture",
    DATABASE_URL: "postgres://fixture@unused.invalid/fixture", BLOB_READ_WRITE_TOKEN: "blob-fixture",
    VIDLASH_LESSON_SANDBOX_SNAPSHOT_ID: "snapshot-fixture",
    INNGEST_EVENT_KEY: "event-fixture", INNGEST_SIGNING_KEY: "signing-fixture", INNGEST_DEV: "0",
    ELEVENLABS_API_KEY: "", FAL_KEY: "", CLOUDINARY_API_SECRET: "", CLOUDINARY_API_KEY: "", CLOUDINARY_CLOUD_NAME: "",
  });
  const network = mock.method(globalThis, "fetch", async (): Promise<Response> => { throw new Error("Unexpected cloud request"); });
  const { inngest, EVENTS } = await import("@/lib/inngest/client");
  const sent: unknown[] = [];
  const send = mock.method(inngest, "send", async (event: unknown) => { sent.push(event); return { ids: ["event-fixture"] }; });
  const { prepareRun } = await import("@/lib/server/run-submission");
  const { chargeRun } = await import("@/lib/server/credits");
  const { LessonError } = await import("@/lib/lessons/author");
  const { lessonIssues } = await import("@/lib/lessons/messages");
  const {
    teachingStudioEnabled, loadTeachingStudioRun, writeTeachingScript, makeTeachingAssets,
    enqueueTeachingVideo, syncTeachingVideo, failTeachingRun,
  } = await import("@/lib/server/teaching-studio");
  try {
    assert(teachingStudioEnabled());
    const owner = randomUUID(), stranger = randomUUID(), projectId = randomUUID();
    const character = { kind: "preset", presetId: "dad" } as const;
    const voice = voiceFor(character);
    const brief = { topic: "How do rainbows form?", duration: 30, tone: "eli5", language: "en" } as const;
    const scriptInput: ScriptRunInput = { brief, character, voice, hookChoice: "auto" };
    const scriptBody = { projectId, ...scriptInput };
    await store.ensureProject({ id: projectId, userId: owner, brief, character, voice });
    await store.addLedger({ userId: owner, delta: 1000, kind: "grant", reason: "fixture", idempotencyKey: "fixture:" + owner });
    const request = (key = randomUUID()) => new Request("http://localhost/api/scripts", { method: "POST", headers: { "Idempotency-Key": key } });
    const submit = async (kind: RunKind, input: object, cost: number, key = randomUUID(), body: { projectId: string; character?: Character } = { projectId, character }) => {
      const pending = await prepareRun(request(key), owner, kind, body);
      assert(!(pending instanceof Response), pending instanceof Response ? await pending.text() : undefined);
      const response = await pending.submit({ input, cost, reason: "Teaching fixture" });
      assert.equal(response.status, 202, JSON.stringify(await response.clone().json()));
      return await response.json() as { runId: string; charged: number };
    };
    const key = randomUUID();
    const scripts = await Promise.all(Array.from({ length: 12 }, () => submit("script", scriptInput, 30, key, scriptBody)));
    const scriptId = scripts[0].runId;
    assert.equal(new Set(scripts.map(run => run.runId)).size, 1);
    assert.equal(scripts.reduce((total, run) => total + run.charged, 0), 30);
    assert.equal(sent.length, 1);
    assert.deepEqual(sent[0], { id: scriptId, name: EVENTS.teachingStudioRequested, data: { runId: scriptId, userId: owner, kind: "script" } });
    assert.equal((await store.findLedger("spend:" + scriptId))?.delta, -30);
    assert.equal((await loadTeachingStudioRun(scriptId, owner, "script"))?.run.id, scriptId);
    assert.equal(await loadTeachingStudioRun(scriptId, stranger, "script"), null);
    assert.equal(await loadTeachingStudioRun(scriptId, owner, "assets"), null);
    await writeTeachingScript(scriptId, stranger);
    assert.equal((await store.getRun(scriptId))?.status, "queued");
    await writeTeachingScript(scriptId, owner);
    await writeTeachingScript(scriptId, owner);
    const written = (await store.getRun(scriptId))?.output as ScriptRunOutput;
    assert.equal((await store.getRun(scriptId))?.status, "done");
    assert(written.scenes.length >= 2);
    assert(written.scenes.every(scene => scene.storyboard.shot_type === "diagram" && !scene.storyboard.show_character));
    assert.deepEqual((await store.getProject(projectId))?.script, {
      title: written.title,
      scenes: written.scenes.map(scene => Object.fromEntries(Object.entries(scene).filter(([key]) => !["storyboard", "renderPrompt"].includes(key)))),
      loop_line: "",
    });
    const balanceAfterIdea = await store.balance(owner);
    const assetInput: AssetsRunInput & { scriptRunId: string } = {
      scriptRunId: scriptId, character, voice, reuse: {},
      scenes: written.scenes.map(scene => ({
        sceneId: scene.scene_id, dialogue: scene.dialogue, visual: scene.visual_idea,
        storyboard: scene.storyboard, makeVoice: true, makeImage: true,
      })),
    };
    const { runId: assetsId } = await submit("assets", assetInput, 0);
    await makeTeachingAssets(assetsId, owner);
    const assets = (await store.getRun(assetsId))?.output as AssetsRunOutput;
    assert.equal(assets.scenes.length, written.scenes.length);
    assert(assets.scenes.every(scene => scene.image.startsWith("data:image/jpeg;base64,") && scene.audioUrl === null && !scene.showCharacter));
    assert(assets.scenes.every(scene => scene.words.length && scene.seconds > 0));
    const reusedInput = {
      ...assetInput, reuse: Object.fromEntries(assets.scenes.map(scene => [scene.sceneId, scene])),
      scenes: assetInput.scenes.map(scene => ({ ...scene, makeVoice: false, makeImage: false })),
    };
    const { runId: reusedId } = await submit("assets", reusedInput, 0);
    await makeTeachingAssets(reusedId, owner);
    assert.deepEqual((await store.getRun(reusedId))?.output, assets);

    const jobs = new Map<string, LessonJob>();
    let enqueueCalls = 0, cancels = 0;
    const queue: TeachingLessonQueue = {
      enqueue: async (userId, input, lesson) => {
        assert.equal(userId, owner);
        enqueueCalls++;
        const previous = jobs.get(input.id);
        if (previous) {
          assert.deepEqual(previous.lesson, lesson, "a retry must use the original script snapshot");
          return structuredClone(previous);
        }
        const job: LessonJob = {
          ...input, lesson, status: "queued", stage: "Waiting to start", progress: 0,
          createdAt: new Date().toISOString(),
        };
        jobs.set(input.id, job);
        return structuredClone(job);
      },
      get: async (userId, id) => {
        assert.equal(userId, owner);
        const job = jobs.get(id);
        if (!job) throw new LessonError("Video not found.", 404);
        return structuredClone(job);
      },
      cancel: async (userId, id) => {
        assert.equal(userId, owner);
        cancels++;
        if (!jobs.delete(id)) throw new LessonError("Video not found.", 404);
      },
    };
    const videoInput: VideoRunInput = {
      assetsRunId: reusedId,
      props: { captionStyle: "minimal", scenes: assets.scenes.map(scene => ({
        image: scene.image, audio: null, words: scene.words, seconds: scene.seconds, pauseAfterMs: scene.pauseAfterMs, showCharacter: false, emphasis: [],
      })) },
    };
    const { runId: videoId } = await submit("video", videoInput, 0);
    await enqueueTeachingVideo(videoId, stranger, queue);
    assert.equal(enqueueCalls, 0);
    await enqueueTeachingVideo(videoId, owner, queue);
    await store.updateProject(projectId, { title: "A later project title" });
    await enqueueTeachingVideo(videoId, owner, queue);
    assert.equal(jobs.size, 1);
    assert.equal(jobs.get(videoId)?.captionStyle, "classic");
    assert.equal(jobs.get(videoId)?.lesson?.title, written.title);
    assert.deepEqual(jobs.get(videoId)?.lesson?.scenes.map(scene => scene.narration), assetInput.scenes.map(scene => scene.dialogue));
    assert.equal(await store.balance(owner), balanceAfterIdea, "assets and video do not charge another idea");
    Object.assign(jobs.get(videoId)!, { status: "running", stage: "Recording narration", progress: 35 });
    assert.deepEqual(await syncTeachingVideo(videoId, owner, queue), { finished: false });
    assert.equal((await store.getRun(videoId))?.progress, 35);
    Object.assign(jobs.get(videoId)!, { status: "done", seconds: 31.25 });
    assert.deepEqual(await syncTeachingVideo(videoId, owner, queue), { finished: true });
    assert.deepEqual((await store.getRun(videoId))?.output, {
      videoUrl: `/api/lessons/${videoId}/video.mp4`, posterUrl: `/api/lessons/${videoId}/poster.jpg`, seconds: 31.25,
    });
    await failTeachingRun(videoId, owner, "video", "late failure", queue);
    assert.equal((await store.getRun(videoId))?.status, "done");
    assert.equal(cancels, 0);

    const { runId: badVideo } = await submit("video", { ...videoInput, assetsRunId: randomUUID() }, 7);
    await assert.rejects(enqueueTeachingVideo(badVideo, owner, queue), /Update the assets/);
    await failTeachingRun(badVideo, stranger, "video", "private provider details", queue);
    assert.equal((await store.getRun(badVideo))?.status, "queued");
    await failTeachingRun(badVideo, owner, "video", "private provider details", queue);
    await failTeachingRun(badVideo, owner, "video", "private provider details", queue);
    assert.equal((await store.getRun(badVideo))?.error, lessonIssues.render);
    assert.equal((await store.findLedger("refund:" + badVideo))?.delta, 7);
    assert.equal((await store.ledger(owner, 100)).filter(row => row.idempotencyKey === "refund:" + badVideo).length, 1);

    const { runId: renderFailure } = await submit("video", videoInput, 9);
    await enqueueTeachingVideo(renderFailure, owner, queue);
    Object.assign(jobs.get(renderFailure)!, { status: "failed", error: "private provider details" });
    await assert.rejects(syncTeachingVideo(renderFailure, owner, queue), { message: lessonIssues.render });
    await failTeachingRun(renderFailure, owner, "video", undefined, queue);
    assert.equal((await store.getRun(renderFailure))?.status, "failed");
    assert.equal((await store.findLedger("refund:" + renderFailure))?.delta, 9);

    const { runId: interrupted } = await submit("video", videoInput, 0);
    await enqueueTeachingVideo(interrupted, owner, queue);
    await failTeachingRun(interrupted, owner, "video", undefined, queue);
    assert.equal((await store.getRun(interrupted))?.status, "failed");
    assert(!jobs.has(interrupted));
    assert.equal(cancels, 1);

    const { runId: raceFinished } = await submit("video", videoInput, 0);
    await enqueueTeachingVideo(raceFinished, owner, queue);
    const racing = { ...queue, cancel: async () => {
      Object.assign(jobs.get(raceFinished)!, { status: "done", seconds: 30 });
      throw new LessonError("Already finished", 409);
    } };
    await failTeachingRun(raceFinished, owner, "video", undefined, racing);
    assert.equal((await store.getRun(raceFinished))?.status, "done", "completion wins the cancel race");

    const { runId: badScript } = await submit("script", { ...scriptInput, brief: { ...brief, topic: "What does this mean?" } }, 30);
    await assert.rejects(writeTeachingScript(badScript, owner), LessonError);
    await failTeachingRun(badScript, owner, "script", "private provider details", queue);
    await failTeachingRun(badScript, owner, "script", "private provider details", queue);
    assert.equal((await store.getRun(badScript))?.error, lessonIssues.writing);
    assert.equal((await store.ledger(owner, 100)).filter(row => row.idempotencyKey === "refund:" + badScript).length, 1);

    // Missing services and unsupported inputs fail before a debit or dispatch.
    const before = { balance: await store.balance(owner), events: sent.length };
    delete process.env.VIDLASH_LESSON_SANDBOX_SNAPSHOT_ID;
    let rejected = await prepareRun(request(), owner, "script", scriptBody);
    assert(rejected instanceof Response);
    assert.equal(rejected.status, 503);
    process.env.VIDLASH_LESSON_SANDBOX_SNAPSHOT_ID = "snapshot-fixture";
    for (const body of [
      { ...scriptBody, character: { kind: "custom", name: "Portrait", image: "data:image/png;base64,AA", consent: true } },
      { ...scriptBody, hookChoice: "user" },
      { ...scriptBody, voice: { ...voice, speed: 1.3 } },
    ]) {
      rejected = await prepareRun(request(), owner, "script", body);
      assert(rejected instanceof Response);
      assert.equal(rejected.status, 400);
    }
    process.env.VIDLASH_STUDIO_ENGINE = "premium";
    rejected = await prepareRun(request(), owner, "script", scriptBody);
    assert(rejected instanceof Response);
    assert.equal(rejected.status, 503, "premium providers are still required in premium mode");
    assert.equal(await store.balance(owner), before.balance);
    assert.equal(sent.length, before.events);
    assert.equal(network.mock.callCount(), 0, "teaching fixtures must never contact a provider");
    assert.equal(await chargeRun(owner, scriptId, 30, "replayed idea").then(value => value.replayed), true);
    process.env.VIDLASH_STUDIO_ENGINE = "teaching";
    process.env.VERCEL_ENV = "production";
    network.mock.mockImplementation(async () => Response.json({ data: {
      executions: "50004", executionsLimit: "50000",
      periodStart: new Date(Date.now() - 10000), periodEnd: new Date(Date.now() + 3600000),
    } }));
    const limited = await prepareRun(request(), owner, "script", scriptBody);
    assert(!(limited instanceof Response));
    const refusal = await limited.submit({ input: scriptInput, cost: 30, reason: "Teaching fixture" });
    assert.equal(refusal.status, 503);
    assert.equal((await refusal.json()).code, "not_dispatched");
    assert.equal(network.mock.callCount(), 1);
    assert.equal(await store.balance(owner), before.balance);
    assert.equal(sent.length, before.events);
    console.log("PASS connected teaching dispatch, single debit under replay, real diagram assets/reuse, ownership, durable video progress/completion, failure refunds, cancellation races and configuration gates. No cloud requests.");
  } finally {
    network.mock.restore();
    send.mock.restore();
    globals.vidlashMemory = true;
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
