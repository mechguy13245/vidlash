/** node --conditions=react-server --import tsx --test scripts/test-lesson-connected.ts */
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { test } from "node:test";
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { promisify } from "node:util";
import { RenderInternals } from "@remotion/renderer";
import { APIError, StreamError } from "@vercel/sandbox";
import { verifyLessonDecode } from "./lesson-sandbox-runner";
import { createArtifactService, type ArtifactBlobStore } from "../lib/lessons/artifacts";
import { createLessonRenderer, type LessonSandboxClient } from "../lib/lessons/render-connected";
import { REQUIRED_LESSON_ARTIFACTS, lessonArtifactPrefix, type ArtifactManifest } from "../lib/lessons/connected-types";
import {
  parseLessonRenderRequest, parseLessonRenderProgress, LESSON_SANDBOX_TIMEOUT, MAX_WORKER_MESSAGE_BYTES,
  type LessonRenderRequest,
} from "../lib/lessons/sandbox-protocol";

const attemptId = "11111111-1111-4111-8111-111111111111";
const parentId = "22222222-2222-4222-8222-222222222222";
const wav = ".voice/" + "a".repeat(64) + ".wav";
const request: LessonRenderRequest = {
  attemptId, duration: 30,
  lesson: { title: "A lesson", mode: "notes", sources: [], scenes: [{ heading: "A scene", narration: "A spoken scene.", visual: "flow|One|Two" }] },
};

function memoryStorage(id = parentId) {
  const files = new Map<string, { bytes: Buffer; contentType: string }>();
  const manifest: ArtifactManifest = {};
  for (const [name, contentType] of [...Object.entries(REQUIRED_LESSON_ARTIFACTS), [wav, "audio/wav"]]) {
    const bytes = Buffer.from("private bytes of " + name);
    const pathname = lessonArtifactPrefix(id) + name;
    files.set(pathname, { bytes, contentType });
    manifest[name] = { pathname, size: bytes.length, contentType };
  }
  const calls = { get: 0, head: 0, put: 0, del: [] as string[], list: 0 };
  const behavior = { ignoreRange: false, truncate: false, foreignList: false, wrongUploadSize: false, stopDeleting: false };
  const metadata = (pathname: string, value: { bytes: Buffer; contentType: string }) => ({
    pathname, contentType: value.contentType, size: value.bytes.length, uploadedAt: new Date(0),
    url: "https://example.invalid/private", downloadUrl: "https://example.invalid/private?download=1",
    contentDisposition: "inline", cacheControl: "private", etag: "test",
  });
  const fake = {
    async head(pathname: string) {
      calls.head++;
      const value = files.get(pathname);
      if (!value) throw new Error("missing");
      return { ...metadata(pathname, value), size: value.bytes.length + (behavior.wrongUploadSize ? 1 : 0) };
    },
    async get(pathname: string, options: { access: string; useCache: boolean; headers?: HeadersInit }) {
      calls.get++;
      assert.equal(options.access, "private");
      assert.equal(options.useCache, false);
      const value = files.get(pathname);
      if (!value) return null;
      let bytes = value.bytes;
      const headers = new Headers();
      const requested = new Headers(options.headers);
      const range = requested.get("range");
      const compressed = value.contentType === "application/json" && requested.get("accept-encoding") !== "identity";
      if (compressed) headers.set("Content-Encoding", "br");
      if (range && !behavior.ignoreRange) {
        const match = /^bytes=(\d+)-(\d+)$/.exec(range)!;
        const start = Number(match[1]), end = Number(match[2]);
        bytes = bytes.subarray(start, end + 1);
        headers.set("Content-Range", `bytes ${start}-${end}/${value.bytes.length}`);
      }
      return {
        // The installed Blob SDK reports 200 even for a Range response.
        statusCode: 200, headers, blob: { ...metadata(pathname, value), size: compressed ? 0 : bytes.length },
        stream: new Response(new Uint8Array(behavior.truncate ? bytes.subarray(0, -1) : bytes)).body!,
      };
    },
    async put(pathname: string, input: AsyncIterable<Uint8Array>, options: { access: string; contentType: string; addRandomSuffix: boolean; allowOverwrite: boolean }) {
      calls.put++;
      assert.equal(options.access, "private");
      assert.equal(options.allowOverwrite, false);
      assert.equal(options.addRandomSuffix, false);
      assert(!files.has(pathname), "an immutable attempt cannot overwrite an artifact");
      const chunks = [];
      for await (const chunk of input) chunks.push(Buffer.from(chunk));
      const value = { bytes: Buffer.concat(chunks), contentType: options.contentType };
      files.set(pathname, value);
      return metadata(pathname, value);
    },
    async list(options: { prefix: string; limit: number }) {
      calls.list++;
      const all = [...files.entries()].filter(([name]) => name.startsWith(options.prefix));
      if (behavior.foreignList) all.push([lessonArtifactPrefix(parentId) + "foreign", { bytes: Buffer.from("foreign"), contentType: "text/plain" }]);
      return { hasMore: all.length > options.limit, blobs: all.slice(0, options.limit).map(([name, file]) => metadata(name, file)) };
    },
    async del(names: string[]) {
      calls.del.push(...names);
      if (!behavior.stopDeleting) for (const name of names) files.delete(name);
    },
  };
  return { files, manifest, calls, behavior, service: createArtifactService(fake as unknown as ArtifactBlobStore) };
}

test("private playback selects preview, forwards exact ranges, and never exposes storage URLs", async () => {
  const { service, manifest, files } = memoryStorage();
  const result = await service.readLessonArtifact(new Request("https://app.invalid", { headers: { Range: "bytes=2-8" } }), manifest, "video.mp4");
  assert.equal(result.status, 206);
  assert.equal(result.headers.get("Content-Range"), `bytes 2-8/${manifest["preview.mp4"].size}`);
  assert.equal(result.headers.get("Cache-Control"), "private, no-store");
  assert.equal(result.headers.get("Content-Length"), "7");
  assert.equal(result.headers.get("Location"), null);
  assert.deepEqual(Buffer.from(await result.arrayBuffer()), files.get(manifest["preview.mp4"].pathname)!.bytes.subarray(2, 9));
  const suffix = await service.readLessonArtifact(new Request("https://app.invalid", { headers: { Range: "bytes=-4" } }), manifest, "video.mp4");
  assert.equal(await suffix.text(), ".mp4");
});

test("HEAD uses metadata only; invalid ranges and non-preview assets cannot leak content", async () => {
  const { service, manifest, calls } = memoryStorage();
  const head = await service.readLessonArtifact(new Request("https://app.invalid", { method: "HEAD", headers: { Range: "bytes=3-" } }), manifest, "video.mp4");
  assert.equal(head.status, 206);
  assert.equal(await head.text(), "");
  assert.equal(calls.head, 1);
  assert.equal(calls.get, 0);
  for (const range of ["bytes=-0", "bytes=999-", "bytes=4-2", "bytes=0-1,4-5", "bytes=9007199254740992-", "bytes=-"]) {
    const result = await service.readLessonArtifact(new Request("https://app.invalid", { headers: { Range: range } }), manifest, "video.mp4");
    assert.equal(result.status, 416, range);
  }
  for (const file of ["transcript.txt", "captions.vtt", wav, "../video.mp4", "preview.mp4"]) {
    await assert.rejects(service.readLessonArtifact(new Request("https://app.invalid"), manifest, file), { status: 404 });
  }
  assert.equal(calls.get, 0);
});

test("exports return masters and text only; corrupt upstream responses fail before debit", async () => {
  const { service, manifest, behavior, files } = memoryStorage();
  const master = await service.readLessonArtifact(null, manifest, "video.mp4", "An exact lesson");
  assert.equal(master.headers.get("Content-Disposition"), 'attachment; filename="an-exact-lesson.mp4"');
  assert.deepEqual(Buffer.from(await master.arrayBuffer()), files.get(manifest["video.mp4"].pathname)!.bytes);
  await assert.rejects(service.readLessonArtifact(null, manifest, "preview.mp4"), { status: 404 });
  behavior.ignoreRange = true;
  await assert.rejects(service.readLessonArtifact(new Request("https://app.invalid", { headers: { Range: "bytes=1-2" } }), manifest, "video.mp4"), { status: 503 });
  behavior.ignoreRange = false;
  behavior.truncate = true;
  const incomplete = await service.readLessonArtifact(null, manifest, "video.mp4");
  await assert.rejects(incomplete.arrayBuffer(), { status: 503 });
});

test("parent hydration preserves exact MP4, captions, timing and voice bytes; uploads are verified", async () => {
  const { service, manifest, files, calls } = memoryStorage();
  const timing = "word-timing.json";
  const bytes = Buffer.from(JSON.stringify({ version: 1, scenes: [] }));
  manifest[timing] = { pathname: lessonArtifactPrefix(parentId) + timing, contentType: "application/json", size: bytes.length };
  files.set(manifest[timing].pathname, { bytes, contentType: "application/json" });
  const temporary = await mkdtemp(path.join(tmpdir(), "vidlash-artifacts-"));
  try {
    const parent = path.join(temporary, "parent");
    await service.hydrateLessonArtifacts(manifest, parent);
    for (const name of ["video.mp4", "captions.vtt", timing, wav])
      assert.deepEqual(await readFile(path.join(parent, name)), files.get(manifest[name].pathname)!.bytes);
    await assert.rejects(readFile(path.join(parent, "preview.mp4")), { code: "ENOENT" });
    const output = path.join(temporary, "output");
    await mkdir(path.join(output, ".voice"), { recursive: true });
    for (const [name, entry] of Object.entries(manifest))
      await writeFile(path.join(output, name), files.get(entry.pathname)!.bytes);
    const uploaded = await service.uploadLessonArtifacts(attemptId, output);
    assert.equal(calls.put, 7);
    assert.equal(calls.head, 7);
    for (const [name, entry] of Object.entries(uploaded)) {
      assert.equal(entry.pathname, lessonArtifactPrefix(attemptId) + name);
      assert.deepEqual(files.get(entry.pathname)!.bytes, await readFile(path.join(output, name)));
      assert.deepEqual(Object.keys(entry).sort(), ["contentType", "pathname", "size"]);
    }
  } finally { await rm(temporary, { recursive: true, force: true }); }
});

test("unsafe, empty and symlink artifacts cannot upload; size mismatches cannot publish", async () => {
  const { service, manifest, files, calls, behavior } = memoryStorage();
  const temporary = await mkdtemp(path.join(tmpdir(), "vidlash-artifacts-"));
  try {
    await mkdir(path.join(temporary, ".voice"));
    for (const [name, entry] of Object.entries(manifest))
      await writeFile(path.join(temporary, name), files.get(entry.pathname)!.bytes);
    await rm(path.join(temporary, "poster.jpg"));
    await symlink(path.join(temporary, "video.mp4"), path.join(temporary, "poster.jpg"));
    await assert.rejects(service.uploadLessonArtifacts(attemptId, temporary));
    assert.equal(calls.put, 0);
    await rm(path.join(temporary, "poster.jpg"));
    await writeFile(path.join(temporary, "poster.jpg"), Buffer.alloc(0));
    await assert.rejects(service.uploadLessonArtifacts(attemptId, temporary));
    assert.equal(calls.put, 0);
    await writeFile(path.join(temporary, "poster.jpg"), "poster");
    behavior.wrongUploadSize = true;
    await assert.rejects(service.uploadLessonArtifacts(attemptId, temporary), /verify private artifact upload/);
    assert.equal(calls.put, 1);
  } finally { await rm(temporary, { recursive: true, force: true }); }
});

test("cleanup deletes partial unpublished attempts without touching other owners or looping indefinitely", async () => {
  const { service, files, calls, behavior } = memoryStorage();
  files.set(lessonArtifactPrefix(attemptId) + "partial.mp4", { bytes: Buffer.from("partial"), contentType: "video/mp4" });
  await service.deleteLessonArtifacts(attemptId);
  assert.deepEqual(calls.del, [lessonArtifactPrefix(attemptId) + "partial.mp4"]);
  assert.equal(files.size, 6);
  behavior.foreignList = true;
  await assert.rejects(service.deleteLessonArtifacts(attemptId), /Unsafe/);
  assert.equal(calls.del.length, 1);
  behavior.foreignList = false;
  behavior.stopDeleting = true;
  files.set(lessonArtifactPrefix(attemptId) + "partial", { bytes: Buffer.from("partial"), contentType: "text/plain" });
  await assert.rejects(service.deleteLessonArtifacts(attemptId), /retried/);
  assert(calls.list <= 20);
});

function rendererFixture() {
  const state = {
    status: "running", exitCode: null as number | null, progress: null as Buffer | null,
    stopped: 0, stopFailure: false, delayedStop: false, getFailure: null as Error | null,
    creation: null as Record<string, unknown> | null, dispatch: null as Record<string, unknown> | null,
    uploads: [] as Array<{ path: string; content: Buffer }>,
  };
  const sandbox = {
    sandboxId: "sbx_unit",
    get status() { return state.status; },
    async mkDir() {}, async writeFiles(files: typeof state.uploads) { state.uploads.push(...files); },
    async runCommand(options: Record<string, unknown>) { state.dispatch = options; return { cmdId: "cmd_unit", exitCode: null }; },
    async getCommand() { return { exitCode: state.exitCode }; },
    async readFile() { return state.progress ? Readable.from([state.progress]) : null; },
    async stop() { if (state.stopFailure) throw new Error("transport"); state.stopped++; state.status = state.delayedStop ? "stopping" : "stopped"; },
  };
  const client = {
    async create(options: Record<string, unknown>) { state.creation = options; return sandbox; },
    async get() { if (state.getFailure) throw state.getFailure; return sandbox; },
  };
  return { state, renderer: createLessonRenderer(client as unknown as LessonSandboxClient) };
}

test("Sandbox launch is detached, snapshot-based and bounded; polling never waits for the command", async () => {
  Object.assign(process.env, { VIDLASH_OFFLINE: "0", VIDLASH_LESSON_SANDBOX_SNAPSHOT_ID: "snap_unit", BLOB_READ_WRITE_TOKEN: "unit-test-only" });
  const { renderer, state } = rendererFixture();
  const handle = await renderer.startLessonRender(request);
  assert.deepEqual(handle, { sandboxId: "sbx_unit", cmdId: "cmd_unit" });
  assert.equal(state.creation?.timeout, LESSON_SANDBOX_TIMEOUT);
  assert(LESSON_SANDBOX_TIMEOUT <= 30 * 60_000);
  assert.deepEqual(state.creation?.source, { type: "snapshot", snapshotId: "snap_unit" });
  assert.equal(state.dispatch?.detached, true);
  assert.deepEqual(Object.keys(state.dispatch?.env as object).sort(), [
    "BLOB_READ_WRITE_TOKEN", "NODE_ENV", "VIDLASH_AI_LIVE", "VIDLASH_ESPEAK_PATH", "VIDLASH_LESSON_VOICE", "VIDLASH_MEDIA_LIVE", "VIDLASH_OFFLINE",
  ].sort());
  assert.equal((await renderer.pollLessonRender(attemptId, handle)).state, "running");
  state.progress = Buffer.from(JSON.stringify({ version: 1, attemptId, state: "running", stage: "Animating scene 1", progress: 50 }));
  assert.deepEqual(await renderer.pollLessonRender(attemptId, handle), { state: "running", stage: "Animating scene 1", progress: 50 });
  state.exitCode = 1;
  assert.equal((await renderer.pollLessonRender(attemptId, handle)).state, "failed");
  state.exitCode = 0;
  state.progress = Buffer.from(JSON.stringify({ version: 1, attemptId, state: "done", manifest: memoryStorage(attemptId).manifest, timeline: { seconds: 2, sceneStarts: [0] } }));
  assert.equal((await renderer.pollLessonRender(attemptId, handle)).state, "done");
  state.progress = Buffer.alloc(MAX_WORKER_MESSAGE_BYTES + 1);
  await assert.rejects(renderer.pollLessonRender(attemptId, handle), /Could not read/);
});

test("prepared narration is staged separately from the worker message and must be reflected in finished artifacts", async () => {
  Object.assign(process.env, {
    VIDLASH_OFFLINE: "0", VIDLASH_LESSON_SANDBOX_SNAPSHOT_ID: "snap_unit", BLOB_READ_WRITE_TOKEN: "unit-test-only",
    SARVAM_API_KEY: "private-speech-fixture", ELEVENLABS_API_KEY: "private-speech-fixture",
  });
  const { renderer, state } = rendererFixture();
  const stem = "b".repeat(64);
  const pack = [{ name: stem + ".wav", bytes: Buffer.from("wav-bytes") },
    { name: stem + ".timing.json", bytes: Buffer.from("timing-bytes") }];
  await assert.rejects(renderer.startLessonRender(request, [{ name: "../unsafe.wav", bytes: Buffer.from("oops") }]));
  assert.equal(state.creation, null);
  const handle = await renderer.startLessonRender(request, pack);
  assert.equal(handle.alignedNarration, true);
  assert.deepEqual(state.uploads.slice(1).map(file => file.path.split("/").slice(-2)), pack.map(file => ["narration", file.name]));
  const env = state.dispatch!.env as Record<string, string>;
  assert.equal(env.VIDLASH_REQUIRE_ALIGNED_NARRATION, "1");
  assert.equal(env.SARVAM_API_KEY, undefined);
  assert.equal(env.ELEVENLABS_API_KEY, undefined);
  const { manifest } = memoryStorage(attemptId);
  const done = { version: 1, attemptId, state: "done", manifest, timeline: { seconds: 2, sceneStarts: [0] } };
  state.progress = Buffer.from(JSON.stringify(done));
  assert.equal((await renderer.pollLessonRender(attemptId, handle)).state, "failed");
  manifest["word-timing.json"] = { pathname: lessonArtifactPrefix(attemptId) + "word-timing.json",
    size: 89, contentType: "application/json" };
  state.progress = Buffer.from(JSON.stringify(done));
  assert.equal((await renderer.pollLessonRender(attemptId, handle)).state, "done");
});

test("stop is idempotent for missing/stopped sandboxes but must not acknowledge API failures", async () => {
  const { renderer, state } = rendererFixture();
  const handle = { sandboxId: "sbx_unit", cmdId: "cmd_unit" };
  state.stopFailure = true;
  await assert.rejects(renderer.stopLessonRender(handle), /Could not confirm/);
  state.stopFailure = false;
  await renderer.stopLessonRender(handle);
  await renderer.stopLessonRender(handle);
  assert.equal(state.stopped, 1);
  state.getFailure = new StreamError("sandbox_not_found", "", "sbx_unit");
  await renderer.stopLessonRender(handle);
  assert.equal((await renderer.pollLessonRender(attemptId, handle)).state, "failed");
  state.getFailure = new APIError(new Response(null, { status: 404 }), {
    json: { error: { code: "sandbox_not_found" } },
  });
  await renderer.stopLessonRender(handle);
  assert.equal((await renderer.pollLessonRender(attemptId, handle)).state, "failed");
  const missingSandbox = new Response(null, { status: 404 });
  Object.defineProperty(missingSandbox, "url", { value: "https://api.vercel.com/api/v1/sandboxes/sbx_unit" });
  state.getFailure = new APIError(missingSandbox, {
    sandboxId: "sbx_unit", json: { error: { code: "not_found" } },
  });
  await renderer.stopLessonRender(handle);
  assert.equal((await renderer.pollLessonRender(attemptId, handle)).state, "failed");
  const missingCommand = new Response(null, { status: 404 });
  Object.defineProperty(missingCommand, "url", { value: "https://api.vercel.com/api/v1/sandboxes/sbx_unit/cmd/cmd_unit" });
  state.getFailure = new APIError(missingCommand, {
    sandboxId: "sbx_unit", json: { error: { code: "not_found" } },
  });
  await assert.rejects(renderer.stopLessonRender(handle), /Could not confirm/);
  state.getFailure = new APIError(new Response(null, { status: 403 }), {
    json: { error: { code: "unauthorized" } },
  });
  await assert.rejects(renderer.stopLessonRender(handle), /Could not confirm/);
  state.getFailure = new APIError(new Response(null, { status: 404 }), {
    json: { error: { code: "unknown_route" } },
  });
  await assert.rejects(renderer.stopLessonRender(handle), /Could not confirm/);
  state.getFailure = null;
  state.status = "running";
  state.delayedStop = true;
  const settled = setTimeout(() => { state.status = "stopped"; }, 20);
  try { await renderer.stopLessonRender(handle); }
  finally { clearTimeout(settled); }
  assert.equal(state.status, "stopped");
  state.status = "running";
  const interrupted = setTimeout(() => { state.getFailure = new Error("transport"); }, 20);
  try { await assert.rejects(renderer.stopLessonRender(handle), /Could not confirm/); }
  finally { clearTimeout(interrupted); }
});

test("the renderer accepts all storyboard themes and legacy lessons", () => {
  assert.equal(parseLessonRenderRequest(request).lesson.theme, undefined);
  for (const theme of ["navy", "teal", "parchment", "coral"]) {
    assert.equal(parseLessonRenderRequest({ ...request, lesson: { ...request.lesson, theme } }).lesson.theme, theme);
  }
  assert.throws(() => parseLessonRenderRequest({ ...request, lesson: { ...request.lesson, theme: "#ff0000" } }));
});

test("request and result protocol rejects cross-attempt artifacts, missing parents and invalid timelines", () => {
  assert.throws(() => parseLessonRenderRequest({ ...request, attemptId: "../foreign" }));
  assert.throws(() => parseLessonRenderRequest({ ...request, reuseNarration: true }));
  assert.throws(() => parseLessonRenderRequest({ ...request, parentManifest: memoryStorage(attemptId).manifest }));
  assert.equal(parseLessonRenderRequest({ ...request, parentManifest: memoryStorage().manifest, reuseNarration: true }).reuseNarration, true);
  const done = { version: 1, attemptId, state: "done", manifest: memoryStorage(attemptId).manifest, timeline: { seconds: 10, sceneStarts: [0, 4] } };
  assert.equal(parseLessonRenderProgress(attemptId, done).state, "done");
  assert.throws(() => parseLessonRenderProgress(attemptId, { ...done, manifest: memoryStorage().manifest }));
  assert.throws(() => parseLessonRenderProgress(attemptId, { ...done, timeline: { seconds: 2, sceneStarts: [0, 3] } }));
  assert.throws(() => parseLessonRenderProgress(attemptId, { ...done, attemptId: parentId }));
  assert.throws(() => parseLessonRenderProgress(attemptId, { ...done, diagnostic: "must never be published" }));
});

test("bundled FFmpeg completely decodes video and audio and detects missing frames or damaged media", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "lesson-decode-test-"));
  try {
    const file = RenderInternals.getExecutablePath({ type: "ffmpeg", binariesDirectory: null, logLevel: "error", indent: false });
    const frames = path.join(directory, "frames.rgb"), speech = path.join(directory, "speech.pcm");
    const fixture = path.join(directory, "fixture.mp4"), damaged = path.join(directory, "damaged.mp4");
    await writeFile(frames, Buffer.alloc(16 * 16 * 3 * 30, 128));
    await writeFile(speech, Buffer.alloc(48_000 * 2));
    await promisify(execFile)(file, [
      "-nostdin", "-v", "error", "-f", "image2pipe", "-frame_size", "768", "-c:v", "rawvideo", "-pixel_format", "rgb24", "-video_size", "16x16", "-framerate", "30", "-i", frames,
      "-f", "s16le", "-ar", "48000", "-ac", "1", "-i", speech,
      "-map", "0:v:0", "-map", "1:a:0", "-c:v", "libx264", "-threads", "1", "-pix_fmt", "yuv420p", "-c:a", "aac",
      "-shortest", "-movflags", "+faststart", fixture,
    ], {
      env: { NODE_ENV: process.env.NODE_ENV, PATH: process.env.PATH, LD_LIBRARY_PATH: path.dirname(file), DYLD_LIBRARY_PATH: path.dirname(file) },
      timeout: 30_000, maxBuffer: 256 * 1024,
    });
    await verifyLessonDecode(fixture, 30);
    await assert.rejects(verifyLessonDecode(fixture, 29), /could not be decoded/);
    await writeFile(damaged, (await readFile(fixture)).subarray(0, 128));
    await assert.rejects(verifyLessonDecode(damaged, 30));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
