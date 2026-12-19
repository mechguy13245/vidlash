import "server-only";
import { execFile, spawn } from "node:child_process";
import { cp, readFile, mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";
import { RenderInternals } from "@remotion/renderer";
import sharp from "sharp";
import { DEFAULT_CAPTION_STYLE, type CaptionStyle } from "./caption-styles";
import { originalTiming } from "./caption-retime";
import { frames, HEIGHT, WIDTH } from "./media-frames";
import { FPS, readWave, recordVoices, webVtt } from "./media-speech";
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

async function encode(dir: string, rate: number, images: AsyncGenerator<Buffer>, source?: string) {
  const { file, env } = binary("ffmpeg");
  const child = spawn(
    file,
    [
      "-v",
      "error",
      "-nostdin",
      "-f",
      "image2pipe",
      "-frame_size",
      String(WIDTH * HEIGHT * 3),
      "-c:v",
      "rawvideo",
      "-pixel_format",
      "rgb24",
      "-video_size",
      WIDTH + "x" + HEIGHT,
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
      "18",
      "-preset",
      "veryfast",
      "-pix_fmt",
      "yuv420p",
      ...(source ? ["-c:a", "copy"] : ["-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", "192k"]),
      "-movflags",
      "+faststart",
      "video.mp4",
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
  return { voices, rate: voices[0].rate };
}

async function reuse(lesson: Lesson, temp: string, parentDir?: string) {
  if (!parentDir) throw new Error("Original video unavailable.");
  const vtt = await readFile(path.join(/*turbopackIgnore: true*/ parentDir, "captions.vtt"), "utf8");
  const timeline = originalTiming(lesson, vtt);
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
  const voices = timeline.map((voice) => {
    const start = offset;
    offset += (voice.frames * 24000 * 2) / FPS;
    return { ...voice, rate: 24000, pcm: pcm.subarray(start, offset) };
  });
  await writeFile(path.join(temp, "captions.vtt"), vtt);
  const cache = path.join(temp, ".voice");
  await mkdir(cache, { mode: 0o700 });
  await cp(path.join(/*turbopackIgnore: true*/ parentDir, ".voice"), cache, { recursive: true }).catch(
    (error) => {
      if (error.code !== "ENOENT") throw error;
    },
  );
  return { voices, rate: 48000 };
}

/** Encode locally. Narration stays offline unless live speech is explicitly enabled. */
export async function renderLesson(
  lesson: Lesson,
  dir: string,
  onStage: Stage,
  duration?: 30 | 60,
  parentDir?: string,
  captionStyle: CaptionStyle = DEFAULT_CAPTION_STYLE,
  captionOnly = false,
) {
  const count = lesson.scenes.length;
  if (count < 1 || count > 20 || !path.isAbsolute(dir)) throw new Error("Invalid lesson render request.");
  const temp = await mkdtemp(path.join(dir, ".render-"));
  try {
    await onStage(captionOnly ? "Updating captions" : "Recording narration", 30);
    const target =
      duration ??
      (lesson.scenes
        .map((s) => s.narration)
        .join(" ")
        .split(/\s+/).length > 100
        ? 60
        : 30);
    const { voices, rate } = captionOnly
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
      captionOnly && parentDir ? path.join(/*turbopackIgnore: true*/ parentDir, "video.mp4") : undefined,
    );
    await onStage("Checking playback", 97);
    const probe = await probeLesson(path.join(temp, "video.mp4"));
    if (probe.frames !== voices.reduce((sum, voice) => sum + voice.frames, 0)) {
      throw new Error("The encoder skipped part of the lesson.");
    }
    for (const file of [".voice", "captions.vtt", "poster.jpg", "video.mp4"]) {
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
