/**
 * Render the twelve direct-question drafts from a completed human-topic run.
 * node --conditions=react-server --import tsx scripts/quality/test-human-media.ts \
 *   .vidlash/quality/<run> .vidlash/quality/<new-media-directory> [--check]
 * No inference, accounts or hosted media. Existing evidence is never overwritten.
 */
import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, mkdir, readFile, realpath, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs, promisify } from "node:util";
import { z } from "zod";
import { humanCases } from "./human-topics-cases";
import { LESSON_SOURCE_PATHS, sourceFingerprint } from "../source-fingerprint";
import type { Lesson } from "../../lib/lessons/types";

const run = promisify(execFile);
const text = z.string().min(1); // Validation must not rewrite a recorded draft.
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const lessonSchema = z.object({
  title: text.max(100), mode: z.enum(["sample", "generated", "notes", "calculated", "reference"]),
  matched: z.boolean().optional(), sources: z.array(z.string()),
  scenes: z.array(z.object({ heading: text.max(70), narration: text.max(1500), visual: z.string().max(250) })).min(1).max(20),
});
const recordSchema = z.object({
  id: text, prompt: text, duration: z.union([z.literal(30), z.literal(60)]), ms: z.number().nonnegative(),
  lesson: lessonSchema.optional(), error: text.optional(),
}).refine(row => !!row.lesson !== !!row.error);
const manifestSchema = z.object({
  schema: z.literal(1), writer: z.enum(["off", "local", "hosted"]), writerModel: z.unknown(),
  sourceCommit: z.string().regex(/^[a-f0-9]{40}$/), sourceFingerprint: hash, casesFingerprint: hash,
  split: z.literal("baseline"), caseIds: z.array(text).min(1).max(24),
});
const completionSchema = z.object({
  finishedAt: z.string().datetime(), observations: z.array(z.object({ id: text })).min(1).max(24),
});
const requiredCases = humanCases.filter(row => row.split === "baseline" && row.kind === "definition");
const limits = { durationToleranceSeconds: 2, captionMinimumSeconds: 0.8, captionMaximumCharactersPerSecond: 22 };
const limitations = [
  "Mechanical validation and sampled frames do not establish factual accuracy, emotional suitability, comprehension or accessibility for every viewer.",
  "Caption duration and reading-speed thresholds are existing internal heuristics, not validated older-adult standards.",
  "Caption coverage and exact text do not prove phoneme-level alignment; audio intelligibility and visual meaning still require listening/viewing review.",
  "This uses the existing local renderer and system voice; it does not test hosted job execution, paid exports or customer-delivered media.",
];

class CheckError extends Error {}
function check(value: unknown, code: string): asserts value {
  if (!value) throw new CheckError(code);
}
const digest = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
const normalize = (value: string) => value.trim().replace(/\s+/g, " ");

async function readJson(file: string) {
  const metadata = await lstat(file);
  check(metadata.isFile() && !metadata.isSymbolicLink() && metadata.size <= 1_048_576, "invalid_evidence_file");
  const raw = await readFile(file);
  return { data: JSON.parse(raw.toString("utf8")) as unknown, sha256: digest(raw) };
}

async function fileDigest(file: string) {
  const hasher = createHash("sha256");
  for await (const chunk of createReadStream(file)) hasher.update(chunk);
  return hasher.digest("hex");
}

async function inspectRun(directory: string) {
  const loaded = await readJson(path.join(directory, "manifest.json"));
  const manifest = manifestSchema.parse(loaded.data);
  check(new Set(manifest.caseIds).size === manifest.caseIds.length, "duplicate_manifest_cases");
  check(manifest.casesFingerprint === digest(JSON.stringify(humanCases)), "frozen_cases_changed");
  check(requiredCases.length === 12 && requiredCases.every(row => manifest.caseIds.includes(row.id)), "twelve_direct_cases_required");
  const completion = await readJson(path.join(directory, "observations.json"));
  const completed = completionSchema.parse(completion.data);
  const completedIds = completed.observations.map(row => row.id);
  check(new Set(completedIds).size === completedIds.length && completedIds.length === manifest.caseIds.length &&
    manifest.caseIds.every(id => completedIds.includes(id)), "incomplete_run_summary");
  const records = new Map<string, { record: z.infer<typeof recordSchema>; sha256: string }>();
  for (const id of manifest.caseIds) {
    const expected = humanCases.find(row => row.id === id && row.split === "baseline");
    check(expected, "unknown_manifest_case");
    const saved = await readJson(path.join(directory, `${id}.json`));
    const record = recordSchema.parse(saved.data);
    check(record.id === id && record.prompt === expected.prompt && record.duration === expected.duration, "record_identity_mismatch");
    records.set(id, { record, sha256: saved.sha256 });
  }
  const currentFingerprint = sourceFingerprint(LESSON_SOURCE_PATHS);
  check(currentFingerprint === manifest.sourceFingerprint, "lesson_source_fingerprint_mismatch");
  return { manifest, manifestSha256: loaded.sha256, completionSha256: completion.sha256, completedAt: completed.finishedAt, records, currentFingerprint };
}

async function privateDirectories(input: string, destination: string) {
  const root = path.resolve(".vidlash/quality");
  const directory = path.resolve(input), output = path.resolve(destination);
  check(directory.startsWith(root + path.sep) && output.startsWith(root + path.sep) && directory !== output, "use_distinct_quality_directories");
  // Direct children keep the containment and no-symlink checks reviewable.
  check(path.dirname(directory) === root && path.dirname(output) === root, "use_direct_quality_children");
  check(await realpath(root) === root && await realpath(directory) === directory, "symlinked_evidence_directory");
  try { await lstat(output); throw new CheckError("output_directory_already_exists"); }
  catch (error) { if (!(error && typeof error === "object" && "code" in error && error.code === "ENOENT")) throw error; }
  return { directory, output };
}

function timestamp(value: string) {
  const parts = /^(\d{2,}):(\d{2}):(\d{2})\.(\d{3})$/.exec(value);
  check(parts && Number(parts[2]) < 60 && Number(parts[3]) < 60, "invalid_caption_timestamp");
  return Number(parts[1]) * 3600 + Number(parts[2]) * 60 + Number(parts[3]) + Number(parts[4]) / 1000;
}

function captionMetrics(raw: string, lesson: Lesson, seconds: number, sceneStarts: number[]) {
  const blocks = raw.trim().split(/\r?\n\r?\n/);
  check(blocks.shift() === "WEBVTT" && blocks.length > 0, "invalid_caption_header");
  let end = 0;
  const cues = blocks.map((block, index) => {
    const [range, ...lines] = block.split(/\r?\n/);
    const endpoints = range.split(" --> ");
    check(endpoints.length === 2 && lines.length > 0, "invalid_caption_cue");
    const start = timestamp(endpoints[0]), finish = timestamp(endpoints[1]);
    check(Math.abs(start - end) < 0.0011 && finish > start, "caption_coverage_gap_or_overlap");
    end = finish;
    const words = lines.join(" ").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
    check(words.length > 0, "invalid_caption_text");
    return { index, start, end: finish, seconds: finish - start, characters: words.length,
      charactersPerSecond: words.length / (finish - start), text: words };
  });
  const expected = normalize(lesson.scenes.map(scene => scene.narration).join(" "));
  check(cues.map(cue => cue.text).join(" ") === expected, "caption_transcript_mismatch");
  check(Math.abs(end - seconds) <= 0.0011, "caption_duration_mismatch");
  check(sceneStarts.length === lesson.scenes.length && sceneStarts[0] === 0, "invalid_scene_timing");
  for (const [index, start] of sceneStarts.entries()) {
    const finish = sceneStarts[index + 1] ?? seconds;
    const sceneCues = cues.filter(cue => cue.start >= start - 0.0011 && cue.end <= finish + 0.0011);
    check(sceneCues.length > 0 && Math.abs(sceneCues[0].start - start) <= 0.0011 &&
      Math.abs(sceneCues.at(-1)!.end - finish) <= 0.0011, "caption_scene_alignment_mismatch");
    check(sceneCues.map(cue => cue.text).join(" ") === normalize(lesson.scenes[index].narration), "caption_scene_transcript_mismatch");
  }
  return {
    cues: cues.length, exactTranscript: true, continuousCoverage: true, sceneTimingAligned: true, coverageSeconds: end,
    minCueSeconds: Math.min(...cues.map(cue => cue.seconds)),
    maxCharactersPerSecond: Math.max(...cues.map(cue => cue.charactersPerSecond)),
    shortCueIndices: cues.filter(cue => cue.seconds < limits.captionMinimumSeconds - 0.0011).map(cue => cue.index),
    fastCueIndices: cues.filter(cue => cue.charactersPerSecond > limits.captionMaximumCharactersPerSecond + 0.05).map(cue => cue.index),
  };
}

type Binary = { file: string; env: NodeJS.ProcessEnv };
async function command(binary: Binary, args: string[], timeout = 90_000) {
  return run(binary.file, ["-nostdin", ...args], { env: binary.env, timeout, maxBuffer: 2 * 1024 * 1024, encoding: "utf8" });
}

async function main() {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: { check: { type: "boolean", default: false } } });
  check(positionals.length === 2, "usage_run_directory_new_media_directory_optional_check");
  const { directory, output } = await privateDirectories(positionals[0], positionals[1]);
  const evidence = await inspectRun(directory);
  const available = requiredCases.filter(row => evidence.records.get(row.id)?.record.lesson).length;
  if (values.check) {
    console.log(JSON.stringify({ validatedRecords: evidence.records.size, requiredClips: 12, availableDrafts: available, sourceFingerprintMatches: true }));
    if (available !== 12) process.exitCode = 1;
    return;
  }
  const previousMask = process.umask(0o077);
  const originalFetch = globalThis.fetch;
  let networkAttempts = 0;
  globalThis.fetch = async () => { networkAttempts++; throw new Error("Network disabled for local media validation."); };
  Object.assign(process.env, {
    VIDLASH_OFFLINE: "1", VIDLASH_AI_LIVE: "0", VIDLASH_AI_MOCK: "1", VIDLASH_MEDIA_LIVE: "0",
    VIDLASH_LESSON_MODEL: "off", VIDLASH_LESSON_VOICE: "", VIDLASH_NARRATION_DIR: "", VIDLASH_TRACE_EXPORT: "",
    VIDLASH_ESPEAK_PATH: "", NEXT_TELEMETRY_DISABLED: "1", REMOTION_DISABLE_TELEMETRY: "1",
  });
  try {
    const [{ renderLesson, probeLesson }, { RenderInternals }, { default: sharp }] = await Promise.all([
      import("../../lib/lessons/render"), import("@remotion/renderer"), import("sharp"),
    ]);
    function binary(type: "ffmpeg" | "ffprobe"): Binary {
      const file = RenderInternals.getExecutablePath({ type, binariesDirectory: null, logLevel: "error", indent: false });
      const dir = path.dirname(file);
      return { file, env: { DYLD_LIBRARY_PATH: dir, LD_LIBRARY_PATH: dir, PATH: process.env.PATH, NODE_ENV: process.env.NODE_ENV } };
    }
    const ffmpeg = binary("ffmpeg"), ffprobe = binary("ffprobe");
    await mkdir(output, { mode: 0o700 });
    const save = (file: string, value: unknown) => writeFile(path.join(output, file), JSON.stringify(value, null, 2) + "\n", { mode: 0o600, flag: "wx" });
    await save("manifest.json", {
      schema: 1, startedAt: new Date().toISOString(), evaluationRun: path.basename(directory),
      evaluationManifestSha256: evidence.manifestSha256, evaluationCompletedAt: evidence.completedAt,
      evaluationCompletionSha256: evidence.completionSha256,
      evaluationSourceCommit: evidence.manifest.sourceCommit,
      renderSourceCommit: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
      validatorSha256: await fileDigest(path.resolve("scripts/quality/test-human-media.ts")), nodeVersion: process.version,
      ffmpegSha256: await fileDigest(ffmpeg.file), ffprobeSha256: await fileDigest(ffprobe.file),
      sourceFingerprint: evidence.currentFingerprint, casesFingerprint: evidence.manifest.casesFingerprint,
      renderer: "existing local renderer", voice: process.platform === "darwin" ? "system Samantha" : "system espeak-ng en-us",
      captionStyle: "pop", concurrency: 1, requestedCaseIds: requiredCases.map(row => row.id), limits, limitations,
    });
    const results: Array<Record<string, unknown>> = [];
    for (const row of requiredCases) {
      const saved = evidence.records.get(row.id)!;
      const started = Date.now();
      const base = { id: row.id, topic: row.topic, requestedSeconds: row.duration, recordSha256: saved.sha256 };
      if (!saved.record.lesson) {
        const result = { ...base, status: "unavailable", reason: "original_attempt_has_no_draft" };
        results.push(result); await save(`${row.id}.json`, result);
        console.log(JSON.stringify({ id: row.id, status: "unavailable" }));
        continue;
      }
      const lesson = saved.record.lesson;
      const dir = path.join(output, row.id);
      await mkdir(dir, { mode: 0o700 });
      await writeFile(path.join(dir, "lesson.json"), JSON.stringify(lesson, null, 2) + "\n", { mode: 0o600, flag: "wx" });
      const transcript = normalize(lesson.scenes.map(scene => scene.narration).join(" "));
      await writeFile(path.join(dir, "transcript.txt"), transcript + "\n", { mode: 0o600, flag: "wx" });
      let stage = "render";
      try {
        let lastProgress = 0;
        const rendered = await renderLesson(lesson, dir, async (_, progress) => {
          check(progress > lastProgress && progress <= 100, "nonmonotonic_render_progress");
          lastProgress = progress;
        }, row.duration, undefined, "pop");
        stage = "probe";
        const mp4 = path.join(dir, "video.mp4");
        const probe = await probeLesson(mp4);
        const { stdout } = await run(ffprobe.file, ["-v", "error", "-show_streams", "-show_format", "-of", "json", mp4],
          { env: ffprobe.env, timeout: 30_000, maxBuffer: 1024 * 1024, encoding: "utf8" });
        const streams = JSON.parse(stdout).streams as Array<Record<string, unknown>>;
        const video = streams.find(stream => stream.codec_type === "video"), audio = streams.find(stream => stream.codec_type === "audio");
        check(video && audio, "missing_video_or_audio_stream");
        const issues: string[] = [];
        const verify = (condition: boolean, code: string) => { if (!condition) issues.push(code); };
        verify(video.codec_name === "h264" && video.width === 1080 && video.height === 1920 && video.avg_frame_rate === "30/1", "unexpected_video_format");
        verify(audio.codec_name === "aac" && audio.sample_rate === "48000" && audio.channels === 2, "unexpected_audio_format");
        verify(Number(video.nb_frames) === probe.frames && Math.abs(probe.frames / 30 - probe.seconds) < 0.0011, "frame_clock_mismatch");
        verify(Math.abs(Number(video.duration) - Number(audio.duration)) <= 0.075, "audio_video_duration_mismatch");
        verify(Math.abs(probe.seconds - rendered.seconds) <= 0.0011, "renderer_probe_mismatch");
        verify(Math.abs(probe.seconds - row.duration) <= limits.durationToleranceSeconds, "requested_duration_outside_tolerance");
        stage = "decode";
        const decoded = await command(ffmpeg, ["-v", "info", "-nostats", "-hide_banner", "-xerror", "-threads", "2", "-i", mp4,
          "-map", "0:v:0", "-map", "0:a:0", "-c:v", "rawvideo", "-threads", "2", "-c:a", "pcm_s16le",
          "-af", "silencedetect=n=-50dB:d=1.8", "-progress", "pipe:1", "-f", "null", "-"], 120_000);
        check(Number([...decoded.stdout.matchAll(/^frame=(\d+)/gm)].at(-1)?.[1]) === probe.frames, "decoded_frame_count_mismatch");
        const longSilences = [...decoded.stderr.matchAll(/silence_start:\s*([\d.]+)/g)].map(match => Number(match[1]));
        stage = "captions";
        const captions = captionMetrics(await readFile(path.join(dir, "captions.vtt"), "utf8"), lesson, probe.seconds, rendered.sceneStarts);
        stage = "sample_frames";
        const samples = [];
        for (const [index, start] of rendered.sceneStarts.entries()) {
          const end = rendered.sceneStarts[index + 1] ?? rendered.seconds;
          const time = Math.min(end - 1 / 30, start + (end - start) * 0.6);
          const name = `scene-${String(index + 1).padStart(2, "0")}.png`;
          await command(ffmpeg, ["-v", "error", "-xerror", "-i", mp4, "-ss", time.toFixed(3), "-map", "0:v:0", "-an", "-frames:v", "1", "-threads", "2", path.join(dir, name)], 30_000);
          const image = await sharp(path.join(dir, name)).metadata();
          check(image.width === 1080 && image.height === 1920, "invalid_decoded_sample_frame");
          samples.push({ scene: index + 1, seconds: time, file: `${row.id}/${name}`, sha256: await fileDigest(path.join(dir, name)) });
        }
        const artifacts = [];
        for (const name of ["video.mp4", "captions.vtt", "poster.jpg", "transcript.txt", "lesson.json"]) {
          const file = path.join(dir, name);
          artifacts.push({ file: `${row.id}/${name}`, bytes: (await stat(file)).size, sha256: await fileDigest(file) });
        }
        const warnings = [
          ...(captions.shortCueIndices.length ? ["caption_duration_heuristic"] : []),
          ...(captions.fastCueIndices.length ? ["caption_speed_heuristic"] : []),
          ...(longSilences.length ? ["long_silence_listening_review"] : []),
        ];
        const result = { ...base, status: issues.length ? "failed" : "passed", issues, elapsedMs: Date.now() - started,
          seconds: probe.seconds, requestedDurationDifferenceSeconds: probe.seconds - row.duration, frames: probe.frames,
          video: { codec: video.codec_name, width: video.width, height: video.height, frameRate: video.avg_frame_rate, seconds: Number(video.duration) },
          audio: { codec: audio.codec_name, sampleRate: Number(audio.sample_rate), channels: audio.channels, seconds: Number(audio.duration) },
          decodedVideoAndAudio: true, sceneStarts: rendered.sceneStarts, captions, longSilenceStartSeconds: longSilences,
          warnings, samples, artifacts };
        results.push(result); await save(`${row.id}.json`, result);
        console.log(JSON.stringify({ id: row.id, status: result.status, seconds: probe.seconds, issues, warnings }));
      } catch (error) {
        const result = { ...base, status: "failed", stage, reason: error instanceof CheckError ? error.message : `${stage}_failed`, elapsedMs: Date.now() - started };
        results.push(result); await save(`${row.id}.json`, result);
        console.log(JSON.stringify({ id: row.id, status: "failed", stage, reason: result.reason }));
      }
    }
    const sourceUnchanged = sourceFingerprint(LESSON_SOURCE_PATHS) === evidence.currentFingerprint;
    const inputsUnchanged = (await fileDigest(path.join(directory, "manifest.json"))) === evidence.manifestSha256 &&
      (await fileDigest(path.join(directory, "observations.json"))) === evidence.completionSha256 &&
      (await Promise.all([...evidence.records].map(async ([id, saved]) => (await fileDigest(path.join(directory, `${id}.json`))) === saved.sha256))).every(Boolean);
    const passed = results.filter(result => result.status === "passed").length;
    const summary = { schema: 1, finishedAt: new Date().toISOString(), requiredClips: 12, passed,
      failed: results.filter(result => result.status === "failed").length, unavailable: results.filter(result => result.status === "unavailable").length,
      sourceUnchanged, inputsUnchanged, networkAttempts, results, limits, limitations };
    await save("results.json", summary);
    if (passed !== 12 || !sourceUnchanged || !inputsUnchanged || networkAttempts) process.exitCode = 1;
    console.log(JSON.stringify({ passed, total: 12, sourceUnchanged, inputsUnchanged, networkAttempts, output }));
  } finally {
    globalThis.fetch = originalFetch;
    process.umask(previousMask);
  }
}

main().catch(error => {
  console.error(error instanceof CheckError ? error.message : "Media matrix validation could not complete. No existing evidence was overwritten.");
  process.exitCode = 1;
});
