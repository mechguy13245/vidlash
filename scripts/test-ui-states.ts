/** Offline regression checks for creator messages, Studio retries and voice selection. */
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mock } from "node:test";
import { lessonIssues, lessonMessage, lengthIssue, progressLabel, titleIssue, topicIssue } from "@/lib/lessons/messages";
import { sceneIssues, scriptIssue } from "@/lib/canvas/validation";
import { MAX_SCENES, MIN_SCENES, LOCAL_CAPTIONS, studioCaptionStyle } from "@/lib/canvas/presets";
import { startScript, waitForScript, waitForVideo } from "@/lib/canvas/api-engine";
import { currentPreviewId, videoInputHash } from "@/lib/canvas/store";
import type { AssetsState, FinalVideo, Script } from "@/lib/canvas/types";
import { recordVoices, FPS } from "@/lib/lessons/media-speech";
import { elevenNarration } from "@/lib/media/tts";
import type { Lesson, LessonJob } from "@/lib/lessons/types";
import { NO_CHARGE_NOTE, progressText, refundNote, videoInfo, videoSteps, waitHint } from "@/components/lessons/lesson-info";

// The wait screen lists only the work a video needs and follows both workers' stages.
function waitingStates() {
  const job: LessonJob = {
    id: randomUUID(), prompt: "Why does a cold glass sweat?", duration: 30, captionStyle: "pop",
    status: "running", stage: "Writing the lesson", progress: 5, createdAt: new Date().toISOString(),
  };
  const written: Lesson = {
    title: "Why a cold glass sweats", mode: "generated", sources: [],
    scenes: [{ heading: "Humid air", narration: "Water vapour in the air condenses on the cold glass.", visual: "" }],
  };
  const states = (value: LessonJob) => videoSteps(value).map((step) => step.state[0]).join("");
  const labels = (value: LessonJob) => videoSteps(value).map((step) => step.label);
  assert.deepEqual(labels(job), [
    "Writing the script", "Checking the script", "Planning scenes", "Recording narration", "Animating scenes", "Saving your video",
  ]);
  // Local SQLite worker, then the hosted renderer's own stages, in the order they arrive.
  for (const [stage, progress, expected] of [
    ["Writing the lesson", 5, "cuuuuu"], ["Checking a related lesson", 8, "cuuuuu"],
    ["Writing narration and planning diagrams", 15, "cuuuuu"], ["Using related reading to plan scenes", 15, "cuuuuu"],
    ["checking script", 20, "dcuuuu"], ["Refining the narration", 22, "dcuuuu"],
    ["Preparing illustrations", 25, "ddcuuu"], ["Preparing the renderer", 26, "ddcuuu"],
    ["Recording narration", 30, "dddcuu"], ["Animating scene 4 of 6", 78, "ddddcu"],
    ["Checking playback", 97, "dddddc"], ["Preparing preview", 98, "dddddc"], ["Saving your video", 99, "dddddc"],
  ] as const) {
    const lesson = progress >= 25 ? written : undefined;
    assert.equal(states({ ...job, stage, progress, lesson }), expected, stage);
    assert.equal(labels({ ...job, stage, progress, lesson }).length, 6, "the list does not change when the script arrives");
  }
  assert.equal(progressText({ ...job, stage: "Animating scene 4 of 6", progress: 78 }), "Animating scene 4 of 6");
  assert.equal(progressText({ ...job, stage: "Recording narration", progress: 30 }), "Recording narration");
  assert.equal(progressText({ ...job, stage: "Checking a related lesson", progress: 8 }), "Writing the script");
  // A stage from a newer or older worker keeps its place from the reported progress.
  assert.equal(progressText({ ...job, stage: "worker: internal diagnostics", progress: 60, lesson: written }), "Animating scenes");
  assert.equal(states({ ...job, stage: "worker: internal diagnostics", progress: 1 }), "cuuuuu");
  // Queued: nothing is marked done or current, and queue messages are unchanged.
  const queued: LessonJob = { ...job, status: "queued", stage: "Waiting to start", progress: 0 };
  assert.equal(states(queued), "uuuuuu");
  assert.equal(progressText(queued), "Queued");
  assert.equal(progressText({ ...queued, queuePosition: 1 }), "Next in line");
  assert.equal(progressText({ ...queued, queuePosition: 3 }), "Queued · 2 videos ahead");
  assert.equal(waitHint(queued), "Usually takes a minute or two once it starts.");
  assert.equal(waitHint(job), "Usually takes a minute or two.");
  // A pasted script, an example or a prepared edit never claims the writer ran.
  for (const mode of ["notes", "sample", "reference", "calculated"] as const) {
    const prepared = { ...job, stage: "Preparing scenes", lesson: { ...written, mode } };
    assert.deepEqual(labels(prepared), ["Preparing scenes", "Recording narration", "Animating scenes", "Saving your video"]);
    assert.equal(states(prepared), "cuuu");
    assert.equal(states({ ...prepared, stage: "Recording narration", progress: 30 }), "dcuu");
  }
  assert.equal(labels({ ...job, lesson: { ...written, mode: "reference", matched: true } }).length, 6);
  // Caption and visual edits reuse the recorded narration.
  for (const edit of [{ captionOnly: true }, { visualOnly: true }] as const) {
    const reuse = { ...job, ...edit, parentId: randomUUID(), lesson: written, stage: "Preparing scenes" };
    assert.deepEqual(labels(reuse), ["Preparing scenes", "Animating scenes", "Saving your video"]);
    assert.equal(states({ ...reuse, stage: "Preparing illustrations", progress: 30 }), "cuu");
    assert.equal(states({ ...reuse, stage: "Animating scene 2 of 5", progress: 60 }), "dcu");
    assert.equal(states({ ...reuse, stage: "Writing the lesson", progress: 5 }), "cuu");
  }
  // Visible metadata has no internal ID.
  assert.equal(videoInfo({ ...job, seconds: 29.8 }), "30 sec · Pop captions");
  assert.equal(videoInfo({ ...job, captionStyle: "classic" }), "Target 30 sec · Classic captions");
  assert(!videoInfo(job).includes(job.id.slice(0, 8)) && !videoInfo(job).includes("#"));
  // The failure view mentions returned credits only for a refund the store recorded.
  assert.equal(refundNote({ ...job, status: "failed", refunded: true }), NO_CHARGE_NOTE);
  assert.equal(NO_CHARGE_NOTE, "No credits were used for this attempt.");
  assert.equal(refundNote({ ...job, status: "failed" }), "");
  assert.equal(refundNote({ ...job, status: "failed", refunded: "true" as unknown as true }), "");
  assert.equal(refundNote({ ...job, refunded: true }), "");
}

async function main() {
  waitingStates();
  const internal = "worker: internal diagnostics";
  assert.equal(lessonMessage(internal, "Retry"), "Retry");
  assert.equal(lessonMessage(lessonIssues.hourly, "Retry"), lessonIssues.hourly);
  assert.equal(progressLabel(internal), "In progress");
  assert.equal(progressLabel("Animating scene 4 of 6"), "Animating scene 4 of 6");
  assert(!titleIssue("", true));
  assert(titleIssue("   ", false));
  assert(!topicIssue("abc"));
  assert(!topicIssue("AI"));
  assert(topicIssue("a "));
  assert(!lengthIssue("a".repeat(2000), 2000, "script"));
  assert.match(lengthIssue("a".repeat(2001), 2000, "script"), /1 character /);
  assert(sceneIssues({ dialogue: " ", visual: "" }, true).dialogue);
  assert(sceneIssues({ dialogue: "Test", visual: "a".repeat(61) }, true).visual);
  assert(!sceneIssues({ dialogue: "Test", visual: "a".repeat(61) }, false).visual);
  assert.equal(MIN_SCENES, 2);
  assert.equal(MAX_SCENES, 8);
  for (const count of [1, 2, 6, 7, 8, 9]) {
    const scenes = Array.from({ length: count }, (_, i) => ({
      id: "s" + i, dialogue: "Test", visual: "Diagram", status: "ready" as const, progress: 100,
    }));
    assert.equal(!!scriptIssue(scenes, true), count < MIN_SCENES || count > MAX_SCENES);
  }
  for (const caption of ["marker", "classic", "pop"] as const) {
    assert.equal(LOCAL_CAPTIONS[studioCaptionStyle(caption)], caption);
  }

  const id = randomUUID();
  const payload = {
    projectId: randomUUID(),
    brief: { topic: "Why does bread rise?", duration: 30, tone: "eli5", language: "en" },
    character: { kind: "preset", presetId: "dad" },
    voice: { voiceId: "narrator", speed: 1, emotion: "upbeat" },
  } as const;
  const keys: string[] = [];
  const temp = await mkdtemp(join(tmpdir(), "vidlash-client-"));
  let reply = () => Response.json({ error: internal }, { status: 429 });
  const fake = mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const key = new Headers(init.headers).get("Idempotency-Key");
    if (key) keys.push(key);
    assert(url.startsWith("/api/") || url.startsWith("https://api.elevenlabs.io/v1/text-to-speech/"));
    return reply();
  });
  try {
    await assert.rejects(startScript(payload), /Too many requests/);
    reply = () => Response.json(keys.length === 2 ? { runId: null } : { runId: id });
    assert.equal(await startScript(payload), id);
    assert.equal(keys.length, 3);
    assert.equal(keys[1], keys[2]);
    reply = () => Response.json({ id, status: "failed", error: internal, progress: 0, stage: internal });
    await assert.rejects(waitForScript(id, (stage) => assert.equal(stage, "In progress")), /Couldn’t finish/);
    reply = () => Response.json({ id, status: "done", progress: 100, output: { scenes: [null] } });
    await assert.rejects(waitForScript(id, () => {}), /Incomplete script/);

    // Preview links must belong to the successful video run. Never accept a raw or download URL.
    const localPreview = `/api/lessons/${id}/video.mp4`;
    const remotePreview = `/api/runs/${id}/preview`;
    for (const videoUrl of [localPreview, remotePreview, localPreview + "?download=1", `/api/runs/${randomUUID()}/preview`, "https://example.com/video.mp4"]) {
      reply = () => Response.json({ id, status: "done", progress: 100, output: { videoUrl } });
      const video = waitForVideo(id, () => {});
      if (videoUrl === localPreview || videoUrl === remotePreview) assert.equal((await video).videoUrl, videoUrl);
      else await assert.rejects(video, /Video link unavailable/);
    }

    const script: Script = {
      runId: randomUUID(), title: "Bread", version: 1,
      scenes: [{ id: "s1", dialogue: "Bread rises.", visual: "Loaf", status: "ready", progress: 100 }],
    };
    const assets: AssetsState = {
      status: "ready", doneRunId: randomUUID(), scriptRunId: script.runId, stage: "", progress: 100, scenes: [], making: [],
    };
    const { character } = payload;
    const preview: FinalVideo = {
      status: "ready", stage: "", progress: 100, runId: id, url: remotePreview,
      madeFor: videoInputHash(script, character, "pop", assets.doneRunId),
    };
    assert.equal(currentPreviewId(preview, script, character, "pop", assets), id);
    assert.equal(currentPreviewId(preview, script, character, "minimal", assets), undefined);
    assert.equal(currentPreviewId(preview, script, character, "hormozi", assets), undefined);
    assert.equal(currentPreviewId(preview, script, character, "pop", { ...assets, scriptRunId: randomUUID() }), undefined);
    assert.equal(currentPreviewId(preview, script, character, "pop", { ...assets, doneRunId: randomUUID() }), undefined);
    assert.equal(currentPreviewId({ ...preview, runId: randomUUID() }, script, character, "pop", assets), undefined);
    assert.equal(currentPreviewId({ ...preview, status: "failed" }, script, character, "pop", assets), undefined);
    script.scenes[0].dialogue = "A different script.";
    assert.equal(currentPreviewId(preview, script, character, "pop", assets), undefined);

    // Even the explicitly enabled connected path gets a synthetic sine wave here.
    const pcm = Buffer.alloc(48000);
    for (let i = 0; i < 24000; i++) pcm.writeInt16LE(Math.round(5000 * Math.sin(i / 20)), i * 2);
    Object.assign(process.env, {
      VIDLASH_OFFLINE: "0", VIDLASH_MEDIA_LIVE: "1", VIDLASH_LESSON_VOICE: "elevenlabs",
      ELEVENLABS_API_KEY: "test-fixture", VIDLASH_NARRATION_DIR: temp,
    });
    reply = () => new Response(new Uint8Array(pcm), { headers: { "content-type": "audio/pcm" } });
    const scene = { heading: "Test", visual: "", narration: "The same sentence." };
    const lesson: Lesson = { title: "Test", mode: "notes", sources: [], scenes: [scene, scene] };
    const before = fake.mock.callCount();
    const voices = await recordVoices(lesson, temp, 30);
    assert.equal(fake.mock.callCount(), before + 1);
    assert.equal(voices[0].rate, 24000);
    assert.equal(voices[0].pcm.length, voices[0].frames * 48000 / FPS);
    assert(voices[0].pcm.subarray(0, pcm.length).equals(pcm));
    const hash = createHash("sha256").update(scene.narration).digest("hex");
    await writeFile(join(temp, hash + ".wav"), voices[0].wave);
    reply = () => Response.json({ error: internal }, { status: 503 });
    await assert.rejects(recordVoices({ ...lesson, scenes: [scene, { ...scene, narration: "Changed." }] }, temp, 30), /Could not record/);
    process.env.VIDLASH_OFFLINE = "1";
    const calls = fake.mock.callCount();
    await assert.rejects(elevenNarration("Test", "example", "test"), /disabled/);
    const ready = await recordVoices(lesson, temp, 30);
    assert.equal(ready[0].cacheKey, hash + ".wav");
    assert.equal(fake.mock.callCount(), calls);
    console.log("PASS creator validation, wait steps and refund note, sanitized errors, retry keys, Studio preview checks and offline voice recording priority");
  } finally {
    fake.mock.restore();
    await rm(temp, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
