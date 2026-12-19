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
import type { Lesson } from "@/lib/lessons/types";

async function main() {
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
    console.log("PASS creator validation, sanitized errors, retry keys, Studio preview checks and offline voice recording priority");
  } finally {
    fake.mock.restore();
    await rm(temp, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
