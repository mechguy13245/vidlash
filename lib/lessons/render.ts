import "server-only";
import { execFile, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { cp, lstat, readFile, mkdir, mkdtemp, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";
import { RenderInternals } from "@remotion/renderer";
import sharp from "sharp";
import { LessonError } from "./author";
import { DEFAULT_CAPTION_STYLE, type CaptionStyle } from "./caption-styles";
import { originalTiming } from "./caption-retime";
import { LESSON_WORD_TIMING_FILE, MAX_WORD_TIMING_BYTES } from "./connected-types";
import { frames, HEIGHT, WIDTH } from "./media-frames";
import { FPS, readWave, recordVoices, webVtt } from "./media-speech";
import { parseNarrationWords } from "./narration-timing";
import type { Lesson } from "./types";

type Stage = (stage: string, progress: number) => Promise<void>;

function binary(type: "ffmpeg" | "ffprobe") {
  const file = RenderInternals.getExecutablePath({
    type,
    binariesDirectory: null,
    logLevel: "error",
    indent: false,
  });
  // Remotion ships its own libraries alongside its binary.
  const dir = path.dirname(file);
  return {
    file,
    env: {
      DYLD_LIBRARY_PATH: dir,
      LD_LIBRARY_PATH: dir,
      PATH: process.env.PATH,
      NODE_ENV: process.env.NODE_ENV,
    },
  };
}

/** The watermarked in-page preview. Two thirds of the master's width keeps
 * text sharp in a 360–420 pixel player on a 2× or 3× screen; 360 × 640 was
 * upscaled more than twofold. Paid MP4 masters stay WIDTH × HEIGHT. */
export const PREVIEW_WIDTH = 720;
export const PREVIEW_HEIGHT = 1280;

async function encode(dir: string, rate: number, images: AsyncGenerator<Buffer>, source?: string, preview?: string) {
  const { file, env } = binary("ffmpeg");
  const width = preview ? PREVIEW_WIDTH : WIDTH;
  const height = preview ? PREVIEW_HEIGHT : HEIGHT;
  const child = spawn(
    file,
    [
      "-v",
      "error",
      "-nostdin",
      "-f",
      "image2pipe",
      "-frame_size",
      String(width * height * 3),
      "-c:v",
      "rawvideo",
      "-pixel_format",
      "rgb24",
      "-video_size",
      width + "x" + height,
      "-framerate",
      String(FPS),
      "-i",
      "pipe:0",
      ...(source ? ["-i", source] : ["-f", "s16le", "-ar", String(rate), "-ac", "1", "-i", "speech.pcm"]),
      "-map",
      "0:v:0",
      "-map",
      "1:a:0",
      "-c:v",
      "libx264",
      "-threads",
      "4",
      "-crf",
      preview ? "26" : "18",
      "-preset",
      "veryfast",
      "-pix_fmt",
      "yuv420p",
      ...(preview
        ? ["-c:a", "aac", "-ac", "1", "-b:a", "64k", "-map_metadata", "-1"]
        : source ? ["-c:a", "copy"] : ["-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", "192k"]),
      "-movflags",
      "+faststart",
      preview ?? "video.mp4",
    ],
    { cwd: dir, env, stdio: ["pipe", "ignore", "pipe"], timeout: 180_000 },
  );
  let diagnostic = "";
  child.stderr.on("data", (chunk) => {
    diagnostic = (diagnostic + chunk).slice(-1024);
  });
  const closed = new Promise<void>((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code) => {
      if (code === 0) resolve();
      else {
        console.error("[vidlash] Local encoding failed", diagnostic);
        reject(new Error("The video encoder did not finish."));
      }
    });
  });
  try {
    await Promise.all([pipeline(images, child.stdin), closed]);
  } finally {
    if (child.exitCode === null) child.kill();
  }
}

// Remotion ships a minimal FFmpeg without drawtext/overlay. Burn the label
// into the downscaled RGB frames, keeping at most one frame in this loop.
// The badge keeps the same share of the frame at any preview size.
async function* previewFrames(dir: string) {
  const unit = PREVIEW_WIDTH / 360;
  const [badgeWidth, badgeHeight, top, right] = [120, 22, 6, 8].map(n => Math.round(n * unit));
  const badge = await sharp(Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${badgeWidth}" height="${badgeHeight}">
      <rect width="100%" height="100%" rx="${badgeHeight / 2}" fill="#10223b" opacity=".86"/>
      <text x="${badgeWidth / 2}" y="${15 * unit}" text-anchor="middle" font-family="sans-serif" font-weight="bold"
        font-size="${12 * unit}" fill="white">VidLash <tspan fill="#95efd2">Preview</tspan></text>
    </svg>`,
  )).ensureAlpha().raw().toBuffer();
  const { file, env } = binary("ffmpeg");
  const decoder = spawn(file, [
    "-nostdin", "-v", "error", "-xerror", "-threads", "2", "-i", "video.mp4",
    "-vf", `scale=${PREVIEW_WIDTH}:${PREVIEW_HEIGHT}`, "-c:v", "rawvideo", "-pix_fmt", "rgb24",
    "-threads", "1", "-f", "image2pipe", "pipe:1",
  ], { cwd: dir, env, stdio: ["ignore", "pipe", "ignore"], timeout: 120_000 });
  const closed = once(decoder, "close").catch(() => [1]);
  const bytes = PREVIEW_WIDTH * PREVIEW_HEIGHT * 3;
  let frame = Buffer.allocUnsafe(bytes), filled = 0;
  try {
    for await (const chunk of decoder.stdout) {
      for (let offset = 0; offset < chunk.length;) {
        const length = chunk.copy(frame, filled, offset);
        filled += length;
        offset += length;
        if (filled < bytes) continue;
        for (let y = 0; y < badgeHeight; y++) {
          let pixel = ((y + top) * PREVIEW_WIDTH + PREVIEW_WIDTH - badgeWidth - right) * 3;
          for (let x = 0; x < badgeWidth; x++) {
            const i = (y * badgeWidth + x) * 4;
            const alpha = badge[i + 3] / 255;
            for (let c = 0; c < 3; c++, pixel++) {
              frame[pixel] = frame[pixel] * (1 - alpha) + badge[i + c] * alpha;
            }
          }
        }
        yield frame;
        frame = Buffer.allocUnsafe(bytes);
        filled = 0;
      }
    }
    if (filled || (await closed)[0] !== 0) throw new Error("Could not decode the preview.");
  } finally {
    if (decoder.exitCode === null) decoder.kill();
  }
}

const previews = new Map<string, Promise<void>>();
let previewQueue = Promise.resolve();

async function makePreview(dir: string, destination: string) {
  const source = path.join(/*turbopackIgnore: true*/ dir, "video.mp4");
  if (!(await stat(source).catch(() => null))?.size) throw new LessonError("Video no longer available.", 404);
  const name = `.preview-${randomUUID()}.mp4`;
  const temporary = path.join(/*turbopackIgnore: true*/ dir, name);
  try {
    await encode(dir, 48000, previewFrames(dir), "video.mp4", name);
    await rename(temporary, destination);
  } finally {
    await rm(temporary, { force: true });
  }
}

// Each attempt has its own immutable directory. Generate on first playback
// so existing jobs work too. Share concurrent seeks and run one encode per
// process. Atomic rename keeps other workers from seeing a partial preview.
export async function ensurePreview(dir: string) {
  const destination = path.join(/*turbopackIgnore: true*/ dir, "preview.mp4");
  if ((await stat(destination).catch(() => null))?.size) return;
  let task = previews.get(dir);
  if (!task) {
    task = previewQueue
      .then(() => makePreview(dir, destination))
      .finally(() => previews.delete(dir));
    previews.set(dir, task);
    previewQueue = task.catch(() => {});
  }
  await task;
}

export async function probeLesson(filePath: string) {
  const { file, env } = binary("ffprobe");
  const { stdout } = await promisify(execFile)(
    file,
    [
      "-v",
      "error",
      "-show_entries",
      "stream=codec_type,codec_name,width,height,duration,nb_frames,avg_frame_rate,pix_fmt,sample_rate,channels",
      "-of",
      "json",
      filePath,
    ],
    { env, timeout: 15_000 },
  );
  const { streams } = JSON.parse(stdout);
  const video = streams.find((s: { codec_type: string }) => s.codec_type === "video");
  const audio = streams.find((s: { codec_type: string }) => s.codec_type === "audio");
  if (
    video?.codec_name !== "h264" ||
    video.width !== WIDTH ||
    video.height !== HEIGHT ||
    video.pix_fmt !== "yuv420p" ||
    video.avg_frame_rate !== FPS + "/1" ||
    audio?.codec_name !== "aac" ||
    audio.sample_rate !== "48000" ||
    audio.channels !== 2 ||
    !(Number(audio.duration) > 0) ||
    !(Math.abs(Number(video.duration) - Number(audio.duration)) <= 0.075)
  ) {
    throw new Error("The exported video failed its playback check.");
  }
  return {
    frames: Number(video.nb_frames),
    seconds: Number(video.duration),
    audioSeconds: Number(audio.duration),
  };
}

async function record(lesson: Lesson, temp: string, seconds: number, parentDir?: string) {
  const voices = await recordVoices(lesson, temp, seconds, parentDir);
  // Keep the original WAV for edits, before fitting scene pauses. Reading
  // it again recreates the per-phrase cues for the new version's timing.
  const cache = path.join(temp, ".voice");
  await mkdir(cache, { mode: 0o700 });
  let remaining = 8 * 1024 * 1024;
  const keys = new Set<string>();
  for (const { wave, cacheKey } of voices) {
    if (keys.has(cacheKey) || wave.length > remaining) continue;
    await writeFile(path.join(cache, cacheKey), wave, { mode: 0o600 });
    remaining -= wave.length;
    keys.add(cacheKey);
  }
  await writeFile(path.join(temp, "speech.pcm"), Buffer.concat(voices.map((v) => v.pcm)));
  await writeFile(path.join(temp, "captions.vtt"), webVtt(voices));
  const hasWordTiming = voices.every(({ words }) => words !== undefined);
  if (hasWordTiming) {
    const scenes = voices.map(({ frames, words }) => ({ frames, words }));
    await writeFile(path.join(temp, LESSON_WORD_TIMING_FILE), JSON.stringify({ version: 1, scenes }), { mode: 0o600 });
  }
  return { voices, rate: voices[0].rate, hasWordTiming };
}

async function savedWordTiming(
  parentDir: string,
  temporary: string,
  lesson: Lesson,
  timeline: ReturnType<typeof originalTiming>,
) {
  const file = path.join(/*turbopackIgnore: true*/ parentDir, LESSON_WORD_TIMING_FILE);
  const info = await lstat(file).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return undefined;
  });
  if (!info) return;
  const invalid = () => new Error("Original word timings do not match this lesson.");
  if (!info.isFile() || info.size < 1 || info.size > MAX_WORD_TIMING_BYTES) throw invalid();
  const content = await readFile(file);
  const { version, scenes } = JSON.parse(content.toString("utf8"));
  if (version !== 1 || !Array.isArray(scenes) || scenes.length !== timeline.length) throw invalid();
  const timings = timeline.map(({ frames, cues }, index) => {
    if (scenes[index]?.frames !== frames) throw invalid();
    const words = parseNarrationWords(lesson.scenes[index].narration, { version, words: scenes[index].words }, frames);
    if (words.some(word => !Number.isInteger(word.start) || !Number.isInteger(word.end))) throw invalid();
    for (const cue of cues) {
      const tokens = words.filter(word => word.start >= cue.start && word.end <= cue.end);
      if (tokens.map(word => word.text).join(" ") !== cue.text) throw invalid();
    }
    return words;
  });
  await writeFile(path.join(temporary, LESSON_WORD_TIMING_FILE), content, { mode: 0o600 });
  return timings;
}

async function reuse(lesson: Lesson, temp: string, parentDir?: string) {
  if (!parentDir) throw new Error("Original video unavailable.");
  const vtt = await readFile(path.join(/*turbopackIgnore: true*/ parentDir, "captions.vtt"), "utf8");
  const timeline = originalTiming(lesson, vtt);
  const timings = await savedWordTiming(parentDir, temp, lesson, timeline);
  // The source AAC is copied untouched in encode(). A mono decode is used
  // only to keep word highlights out of long pauses when changing style.
  const { file, env } = binary("ffmpeg");
  const decoded = path.join(temp, "timing.wav");
  await promisify(execFile)(
    file,
    [
      "-nostdin",
      "-v",
      "error",
      "-i",
      path.join(/*turbopackIgnore: true*/ parentDir, "video.mp4"),
      "-map",
      "0:a:0",
      "-ar",
      "24000",
      "-ac",
      "1",
      "-c:a",
      "pcm_s16le",
      "-f",
      "wav",
      decoded,
    ],
    {
      env,
      encoding: "buffer",
      timeout: 30_000,
      maxBuffer: 32 * 1024 * 1024,
    },
  );
  const { pcm } = readWave(await readFile(decoded));
  let offset = 0;
  const voices = timeline.map((voice, index) => {
    const start = offset;
    offset += (voice.frames * 24000 * 2) / FPS;
    return { ...voice, rate: 24000, pcm: pcm.subarray(start, offset), words: timings?.[index] };
  });
  await writeFile(path.join(temp, "captions.vtt"), vtt);
  const cache = path.join(temp, ".voice");
  await mkdir(cache, { mode: 0o700 });
  await cp(path.join(/*turbopackIgnore: true*/ parentDir, ".voice"), cache, { recursive: true }).catch(
    (error) => {
      if (error.code !== "ENOENT") throw error;
    },
  );
  return { voices, rate: 48000, hasWordTiming: !!timings };
}

/** Encode locally. Narration stays offline unless live speech is explicitly enabled. */
export async function renderLesson(
  lesson: Lesson,
  dir: string,
  onStage: Stage,
  duration?: 30 | 60,
  parentDir?: string,
  captionStyle: CaptionStyle = DEFAULT_CAPTION_STYLE,
  reuseNarration = false,
) {
  const count = lesson.scenes.length;
  if (count < 1 || count > 20 || !path.isAbsolute(dir)) throw new Error("Invalid lesson render request.");
  const temp = await mkdtemp(path.join(dir, ".render-"));
  try {
    await onStage(reuseNarration ? "Preparing illustrations" : "Recording narration", 30);
    const target =
      duration ??
      (lesson.scenes
        .map((s) => s.narration)
        .join(" ")
        .split(/\s+/).length > 100
        ? 60
        : 30);
    const { voices, rate, hasWordTiming } = reuseNarration
      ? await reuse(lesson, temp, parentDir)
      : await record(lesson, temp, target, parentDir);
    const images = frames(
      lesson,
      voices,
      async (pixels) => {
        await sharp(pixels, { raw: { width: WIDTH, height: HEIGHT, channels: 3 } })
          .jpeg({ quality: 92 })
          .toFile(path.join(temp, "poster.jpg"));
      },
      (i) => onStage(`Animating scene ${i + 1} of ${count}`, 43 + Math.round((i / count) * 52)),
      captionStyle,
    );
    await encode(
      temp,
      rate,
      images,
      reuseNarration && parentDir ? path.join(/*turbopackIgnore: true*/ parentDir, "video.mp4") : undefined,
    );
    await onStage("Checking playback", 97);
    const probe = await probeLesson(path.join(temp, "video.mp4"));
    if (probe.frames !== voices.reduce((sum, voice) => sum + voice.frames, 0)) {
      throw new Error("The encoder skipped part of the lesson.");
    }
    const files = [".voice", "captions.vtt", "poster.jpg", "video.mp4"];
    if (hasWordTiming) files.push(LESSON_WORD_TIMING_FILE);
    for (const file of files) {
      await rename(
        path.join(/*turbopackIgnore: true*/ temp, file),
        path.join(/*turbopackIgnore: true*/ dir, file),
      );
    }
    let elapsed = 0;
    const sceneStarts = voices.map((voice) => {
      const start = elapsed / FPS;
      elapsed += voice.frames;
      return start;
    });
    return { sceneStarts, seconds: probe.seconds };
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
