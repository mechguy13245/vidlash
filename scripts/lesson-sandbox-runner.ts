import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rename, rm, stat, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { RenderInternals } from "@remotion/renderer";
import sharp from "sharp";
import { renderLesson, ensurePreview, probeLesson, PREVIEW_WIDTH, PREVIEW_HEIGHT } from "../lib/lessons/render";
import { FPS, readWave } from "../lib/lessons/media-speech";
import { LESSON_WORD_TIMING_FILE } from "../lib/lessons/connected-types";
import { hydrateLessonArtifacts, uploadLessonArtifacts } from "../lib/lessons/artifacts";
import {
  LESSON_PROGRESS_FILE, LESSON_WORK_DIRECTORY, MAX_WORKER_MESSAGE_BYTES, LESSON_ESPEAK_PATH,
  parseLessonRenderRequest, type LessonRenderRequest,
} from "../lib/lessons/sandbox-protocol";

const execute = promisify(execFile);

function executable(type: "ffmpeg" | "ffprobe") {
  const file = RenderInternals.getExecutablePath({ type, binariesDirectory: null, logLevel: "error", indent: false });
  return { file, env: { NODE_ENV: process.env.NODE_ENV, PATH: process.env.PATH, LD_LIBRARY_PATH: path.dirname(file), DYLD_LIBRARY_PATH: path.dirname(file) } };
}

/** Decode both streams completely using codecs included in Remotion's minimal FFmpeg. */
export async function verifyLessonDecode(filePath: string, expectedFrames: number) {
  const { file, env } = executable("ffmpeg");
  const { stdout } = await execute(file, [
    "-nostdin", "-nostats", "-v", "error", "-xerror", "-threads", "2", "-i", filePath,
    "-map", "0:v:0", "-map", "0:a:0", "-c:v", "rawvideo", "-threads", "1", "-c:a", "pcm_s16le",
    "-progress", "pipe:1", "-f", "null", "-",
  ], { env, timeout: 60_000, maxBuffer: 256 * 1024 });
  const decodedFrames = Number([...stdout.matchAll(/^frame=(\d+)/gm)].at(-1)?.[1]);
  if (decodedFrames !== expectedFrames || !/^progress=end$/m.test(stdout))
    throw new Error("The complete video could not be decoded.");
}

async function checkArtifacts(directory: string, request: LessonRenderRequest) {
  const master = await probeLesson(path.join(directory, "video.mp4"));
  const { width, height, format } = await sharp(path.join(directory, "poster.jpg")).metadata();
  if (width !== 1080 || height !== 1920 || format !== "jpeg") throw new Error("Invalid lesson poster.");
  const transcript = request.lesson.scenes.map(scene => scene.narration).join("\n\n") + "\n";
  if (await readFile(path.join(directory, "transcript.txt"), "utf8") !== transcript)
    throw new Error("Invalid lesson transcript.");
  const vtt = await readFile(path.join(directory, "captions.vtt"), "utf8");
  if (!vtt.startsWith("WEBVTT\n") || !vtt.includes(" --> ")) throw new Error("Invalid lesson captions.");
  const { file, env } = executable("ffprobe");
  const { stdout } = await execute(file, [
    "-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,duration,nb_frames,avg_frame_rate,channels", "-of", "json",
    path.join(directory, "preview.mp4"),
  ], { env, timeout: 30_000, maxBuffer: 32 * 1024 });
  const streams = JSON.parse(stdout).streams as Record<string, string | number>[];
  const video = streams.find(stream => stream.codec_type === "video");
  const audio = streams.find(stream => stream.codec_type === "audio");
  if (video?.codec_name !== "h264" || video.width !== PREVIEW_WIDTH || video.height !== PREVIEW_HEIGHT ||
    video.avg_frame_rate !== FPS + "/1" || Number(video.nb_frames) !== master.frames ||
    Math.abs(Number(video.duration) - master.seconds) > 0.075 ||
    audio?.codec_name !== "aac" || audio.channels !== 1 || Math.abs(Number(audio.duration) - master.seconds) > 0.075)
    throw new Error("Invalid lesson preview.");
  return master;
}

async function saveProgress(attemptId: string, data: Record<string, unknown>) {
  const bytes = Buffer.from(JSON.stringify({ version: 1, attemptId, ...data }));
  if (bytes.length > MAX_WORKER_MESSAGE_BYTES) throw new Error("Render result is too large.");
  const temporary = LESSON_PROGRESS_FILE + ".tmp";
  await writeFile(temporary, bytes, { mode: 0o600 });
  await rename(temporary, LESSON_PROGRESS_FILE);
}

export async function runLessonSandbox(value: unknown) {
  const request = parseLessonRenderRequest(value);
  const directory = await mkdtemp(path.join(LESSON_WORK_DIRECTORY, "render-"));
  let parent: string | undefined;
  try {
    await saveProgress(request.attemptId, { state: "running", stage: "Preparing illustrations", progress: 26 });
    if (request.parentManifest) {
      parent = await mkdtemp(path.join(LESSON_WORK_DIRECTORY, "parent-"));
      await hydrateLessonArtifacts(request.parentManifest, parent);
    }
    const timeline = await renderLesson(request.lesson, directory,
      (stage, progress) => saveProgress(request.attemptId, { state: "running", stage, progress }),
      request.duration, parent, request.captionStyle, request.reuseNarration);
    await writeFile(path.join(directory, "transcript.txt"), request.lesson.scenes.map(scene => scene.narration).join("\n\n") + "\n", { mode: 0o600 });
    await saveProgress(request.attemptId, { state: "running", stage: "Preparing preview", progress: 98 });
    await ensurePreview(directory);
    const checked = await checkArtifacts(directory, request);
    if (!request.reuseNarration && process.env.VIDLASH_REQUIRE_ALIGNED_NARRATION === "1" &&
      !(await stat(path.join(directory, LESSON_WORD_TIMING_FILE))).isFile()) throw new Error("Missing word timings.");
    if (checked.seconds !== timeline.seconds || timeline.sceneStarts.length !== request.lesson.scenes.length)
      throw new Error("Invalid lesson timeline.");
    await saveProgress(request.attemptId, { state: "running", stage: "Saving your video", progress: 99 });
    const manifest = await uploadLessonArtifacts(request.attemptId, directory);
    await saveProgress(request.attemptId, { state: "done", manifest, timeline });
  } catch {
    await saveProgress(request.attemptId, { state: "failed" }).catch(() => {});
    throw new Error("Lesson rendering failed.");
  } finally {
    await rm(directory, { recursive: true, force: true }).catch(() => {});
    if (parent) await rm(parent, { recursive: true, force: true }).catch(() => {});
  }
}

/** Verify the speech engine, staged word timings, video, and revision audio. */
export async function checkLessonRuntime() {
  const temporary = await mkdtemp(path.join(tmpdir(), "vidlash-runtime-"));
  const priorPack = process.env.VIDLASH_NARRATION_DIR;
  const priorAlignment = process.env.VIDLASH_REQUIRE_ALIGNED_NARRATION;
  try {
    const { stdout: family } = await execute("fc-match", ["-f", "%{family}", "DejaVu Sans"], { timeout: 10_000 });
    if (!family.includes("DejaVu Sans")) throw new Error("The teaching font is missing.");
    for (const [voice, text] of [["en-us", "The voice is ready."], ["es", "La voz está lista."]]) {
      const file = path.join(temporary, voice + ".wav");
      await execute(LESSON_ESPEAK_PATH, ["-v", voice, "-w", file, text], { timeout: 30_000 });
      readWave(await readFile(file));
    }
    const request: LessonRenderRequest = {
      attemptId: "00000000-0000-4000-8000-000000000001", duration: 30,
      lesson: { title: "Renderer check", mode: "notes", sources: [], scenes: [
        { heading: "A moving circle", narration: "The voice is ready.", visual: "flow|Circle|Line" },
      ] },
    };
    const original = path.join(temporary, "original"), revision = path.join(temporary, "revision");
    await mkdir(original);
    await mkdir(revision);
    const pack = path.join(temporary, "pack");
    await mkdir(pack);
    const narration = request.lesson.scenes[0].narration;
    const key = createHash("sha256").update(narration).digest("hex");
    const wav = path.join(pack, key + ".wav");
    const { file: ffmpeg, env: ffmpegEnv } = executable("ffmpeg");
    await execute(ffmpeg, [
      "-nostdin", "-v", "error", "-i", path.join(temporary, "en-us.wav"), "-ar", "24000", "-ac", "1", "-c:a", "pcm_s16le", wav,
    ], { env: ffmpegEnv, timeout: 30_000 });
    const spoken = readWave(await readFile(wav)).pcm.length / 48000;
    const tokens = narration.split(" ");
    const words = tokens.map((text, index) => ({
      text, start: spoken * (index + .05) / tokens.length, end: spoken * (index + .9) / tokens.length,
    }));
    await writeFile(path.join(pack, key + ".timing.json"), JSON.stringify({ version: 1, words }));
    process.env.VIDLASH_NARRATION_DIR = pack;
    process.env.VIDLASH_REQUIRE_ALIGNED_NARRATION = "1";
    await renderLesson(request.lesson, original, async () => {}, 30);
    const beforeWords = await readFile(path.join(original, LESSON_WORD_TIMING_FILE));
    await writeFile(path.join(original, "transcript.txt"), request.lesson.scenes[0].narration + "\n");
    await ensurePreview(original);
    const before = await checkArtifacts(original, request);
    await rm(pack, { recursive: true, force: true });
    await renderLesson(request.lesson, revision, async () => {}, 30, original, "classic", true);
    if (!beforeWords.equals(await readFile(path.join(revision, LESSON_WORD_TIMING_FILE))))
      throw new Error("Revision word timings changed.");
    const after = await probeLesson(path.join(revision, "video.mp4"));
    if (before.seconds !== after.seconds || before.frames !== after.frames) throw new Error("Revision timing changed.");
    if (!(await readFile(path.join(original, "captions.vtt"))).equals(await readFile(path.join(revision, "captions.vtt"))))
      throw new Error("Revision captions changed.");
    const { file, env } = executable("ffmpeg");
    const audio = async (directory: string) => (await execute(file, [
      "-v", "error", "-i", path.join(directory, "video.mp4"), "-map", "0:a:0", "-c:a", "copy", "-f", "adts", "pipe:1",
    ], { env, timeout: 30_000, encoding: "buffer", maxBuffer: 8 * 1024 * 1024 })).stdout;
    if (!(await audio(original)).equals(await audio(revision))) throw new Error("Revision audio changed.");
    await verifyLessonDecode(path.join(original, "video.mp4"), before.frames);
  } finally {
    if (priorPack === undefined) delete process.env.VIDLASH_NARRATION_DIR;
    else process.env.VIDLASH_NARRATION_DIR = priorPack;
    if (priorAlignment === undefined) delete process.env.VIDLASH_REQUIRE_ALIGNED_NARRATION;
    else process.env.VIDLASH_REQUIRE_ALIGNED_NARRATION = priorAlignment;
    await rm(temporary, { recursive: true, force: true });
  }
}

async function main() {
  if (process.argv[2] === "--check-runtime") return checkLessonRuntime();
  if (process.argv[2] !== LESSON_WORK_DIRECTORY + "/request.json") throw new Error("Invalid worker invocation.");
  const file = process.argv[2];
  const info = await stat(file);
  if (!info.isFile() || info.size > MAX_WORKER_MESSAGE_BYTES) throw new Error("Invalid render request.");
  return runLessonSandbox(JSON.parse(await readFile(file, "utf8")));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    // The snapshot self-check uses fixed public fixtures and no service credentials.
    // Per-account worker failures never expose their underlying diagnostics.
    console.error(process.argv[2] === "--check-runtime" && error instanceof Error ? error.message : "Lesson runtime failed.");
    process.exitCode = 1;
  });
}
