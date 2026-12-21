/** Run with node --conditions=react-server --import tsx scripts/test-lesson-render.ts [0-3] [30|60], --script or --matrix */
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { RenderInternals } from "@remotion/renderer";
import { mkdir, mkdtemp, readFile, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { type Lesson } from "../lib/lessons/types";
import { prepareLesson } from "../lib/lessons/author";
import { sampleLesson } from "../lib/lessons/samples";
import { narrate } from "../lib/lessons/media-speech";
import { ensurePreview, PREVIEW_HEIGHT, PREVIEW_WIDTH, probeLesson, renderLesson } from "../lib/lessons/render";

async function check(lesson: Lesson, duration: 30 | 60, dir: string, parentDir?: string) {
  const startTime = Date.now();
  await mkdir(dir, { mode: 0o700 });
  let lastProgress = 0;
  await renderLesson(
    lesson,
    dir,
    async (stage, progress) => {
      assert(progress > lastProgress && progress <= 100);
      lastProgress = progress;
      assert(stage);
    },
    duration,
    parentDir,
  );
  assert.deepEqual((await readdir(dir)).sort(), [".voice", "captions.vtt", "poster.jpg", "video.mp4"]);
  const { width, height } = await sharp(path.join(dir, "poster.jpg")).metadata();
  assert.equal(width, 1080);
  assert.equal(height, 1920);
  const probe = await probeLesson(path.join(dir, "video.mp4"));
  console.log(path.basename(dir), probe, ((Date.now() - startTime) / 1000).toFixed(2) + "s to render");
  if (lesson.mode === "sample") assert(Math.abs(probe.seconds - duration) <= 2);
  // Decode the entire movie, checking every frame and listening for dead air.
  const ffmpeg = RenderInternals.getExecutablePath({
    type: "ffmpeg",
    logLevel: "error",
    binariesDirectory: null,
    indent: false,
  });
  const decode = spawnSync(
    ffmpeg,
    [
      "-nostdin",
      "-nostats",
      "-hide_banner",
      "-xerror",
      "-threads",
      "4",
      "-i",
      path.join(dir, "video.mp4"),
      "-c:v",
      "rawvideo",
      "-threads",
      "2",
      "-progress",
      "pipe:1",
      "-af",
      "silencedetect=n=-50dB:d=1.8",
      "-f",
      "null",
      "-",
    ],
    {
      env: {
        NODE_ENV: process.env.NODE_ENV,
        DYLD_LIBRARY_PATH: path.dirname(ffmpeg),
        LD_LIBRARY_PATH: path.dirname(ffmpeg),
      },
      timeout: 60_000,
      encoding: "utf8",
    },
  );
  assert.equal(decode.status, 0, decode.stderr);
  assert.doesNotMatch(decode.stderr, /silence_start/);
  assert.equal(Number([...decode.stdout.matchAll(/^frame=(\d+)/gm)].at(-1)?.[1]), probe.frames);
  const vtt = (await readFile(path.join(dir, "captions.vtt"), "utf8")).trim().split("\n\n");
  assert.equal(vtt.shift(), "WEBVTT");
  let last = 0;
  const transcript = vtt
    .map((cue) => {
      const [range, text] = cue.split("\n");
      const [start, end] = range.split(" --> ").map((t) => Date.parse("1970-01-01T" + t + "Z"));
      assert.equal(start, last);
      assert(end > start);
      last = end;
      return text.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
    })
    .join(" ");
  assert.equal(transcript, lesson.scenes.map((s) => s.narration).join(" "));
  assert(Math.abs(last / 1000 - probe.seconds) < 0.001);
  await checkPreview(dir, probe, ffmpeg);
  if (parentDir) {
    const old = await readdir(path.join(parentDir, ".voice"));
    const current = await readdir(path.join(dir, ".voice"));
    const shared = current.filter((key) => old.includes(key));
    assert.equal(shared.length, lesson.scenes.length - 1);
    for (const key of shared) {
      assert.deepEqual(
        await readFile(path.join(parentDir, ".voice", key)),
        await readFile(path.join(dir, ".voice", key)),
      );
    }
    console.log("Recording reuse", shared.length, "of", current.length);
  }
  // Reusing exact input leaves the scratch directory empty. A modified
  // line must produce a separate WAV without touching the old version.
  const temp = await mkdtemp(path.join(dir, "revision-"));
  try {
    const wpm = Math.round((transcript.split(/\s+/).length * 60) / duration);
    const prior = await narrate(lesson.scenes[0].narration, temp, 0, wpm, dir);
    assert.deepEqual(await readdir(temp), []);
    assert((await readdir(path.join(dir, ".voice"))).includes(prior.cacheKey));
    const changed = await narrate("A different explanation.", temp, 0, wpm, dir);
    assert.notEqual(prior.cacheKey, changed.cacheKey);
    assert.notDeepEqual(prior.pcm, changed.pcm);
    assert.deepEqual((await readdir(temp)).sort(), ["0.txt", "0.wav"]);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

// The watermarked in-page preview: every frame and the audio, at the sharper
// preview size, with the badge burned into the top right corner. The master
// on disk is left untouched.
async function checkPreview(dir: string, master: Awaited<ReturnType<typeof probeLesson>>, ffmpeg: string) {
  const before = await readFile(path.join(dir, "video.mp4"));
  const startTime = Date.now();
  await ensurePreview(dir);
  const seconds = (Date.now() - startTime) / 1000;
  assert((await readFile(path.join(dir, "video.mp4"))).equals(before));
  const env = { NODE_ENV: process.env.NODE_ENV, DYLD_LIBRARY_PATH: path.dirname(ffmpeg), LD_LIBRARY_PATH: path.dirname(ffmpeg) };
  const ffprobe = RenderInternals.getExecutablePath({ type: "ffprobe", logLevel: "error", binariesDirectory: null, indent: false });
  const probe = spawnSync(ffprobe, [
    "-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,nb_frames,duration,channels", "-of", "json",
    path.join(dir, "preview.mp4"),
  ], { env, encoding: "utf8" });
  assert.equal(probe.status, 0, probe.stderr);
  const streams: Record<string, string | number>[] = JSON.parse(probe.stdout).streams;
  const video = streams.find((s) => s.codec_type === "video")!;
  const audio = streams.find((s) => s.codec_type === "audio")!;
  assert.deepEqual([video.codec_name, video.width, video.height], ["h264", PREVIEW_WIDTH, PREVIEW_HEIGHT]);
  assert.equal(Number(video.nb_frames), master.frames);
  assert(Math.abs(Number(video.duration) - master.seconds) <= 0.075);
  assert.deepEqual([audio.codec_name, audio.channels], ["aac", 1]);
  const first = spawnSync(ffmpeg, ["-v", "error", "-i", path.join(dir, "preview.mp4"), "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "pipe:1"],
    { env, maxBuffer: 32 * 1024 * 1024 });
  // Compared with the poster (the master's first frame), only the badge in the
  // top right corner changes: its pill and "VidLash Preview" lettering.
  const unit = PREVIEW_WIDTH / 360;
  const [width, height, top, right] = [120, 22, 6, 8].map((n) => Math.round(n * unit));
  const poster = await sharp(path.join(dir, "poster.jpg")).resize(PREVIEW_WIDTH, PREVIEW_HEIGHT).removeAlpha().raw().toBuffer();
  const shown = await sharp(first.stdout).removeAlpha().raw().toBuffer();
  const change = (left: number) => {
    let sum = 0;
    for (let y = top; y < top + height; y++) {
      for (let i = (y * PREVIEW_WIDTH + left) * 3; i < (y * PREVIEW_WIDTH + left + width) * 3; i++) sum += Math.abs(shown[i] - poster[i]);
    }
    return sum / (width * height * 3);
  };
  const badge = change(PREVIEW_WIDTH - width - right), beside = change(PREVIEW_WIDTH - 2 * width - 2 * right);
  assert(badge > 12 && badge > 4 * beside, `The preview watermark is missing (${badge.toFixed(1)} vs ${beside.toFixed(1)})`);
  const { size } = await stat(path.join(dir, "preview.mp4"));
  console.log("preview", PREVIEW_WIDTH + "x" + PREVIEW_HEIGHT, (size / 1e6).toFixed(2) + " MB", seconds.toFixed(2) + "s to encode");
}

async function checkRestyle(root: string) {
  const original = path.join(root, "bread-30");
  const copy = path.join(root, "new-captions");
  await mkdir(copy);
  const lesson = sampleLesson(3, 30);
  const progress = async (stage: string) => {
    assert.doesNotMatch(stage, /recording/i);
  };
  await assert.rejects(renderLesson(lesson, copy, progress, 30, undefined, "classic", true), /unavailable/);
  const result = await renderLesson(lesson, copy, progress, 30, original, "classic", true);
  assert.equal(result.seconds, (await probeLesson(path.join(original, "video.mp4"))).seconds);
  const file = (dir: string, name: string) => readFile(path.join(dir, name));
  assert.deepEqual(await file(copy, "captions.vtt"), await file(original, "captions.vtt"));
  assert.notDeepEqual(await file(copy, "poster.jpg"), await file(original, "poster.jpg"));
  const ffmpeg = RenderInternals.getExecutablePath({
    type: "ffmpeg",
    logLevel: "error",
    binariesDirectory: null,
    indent: false,
  });
  function audio(directory: string) {
    const audio = spawnSync(
      ffmpeg,
      [
        "-v",
        "error",
        "-i",
        path.join(directory, "video.mp4"),
        "-map",
        "0:a:0",
        "-c:a",
        "copy",
        "-f",
        "adts",
        "-",
      ],
      {
        env: {
          NODE_ENV: process.env.NODE_ENV,
          DYLD_LIBRARY_PATH: path.dirname(ffmpeg),
          LD_LIBRARY_PATH: path.dirname(ffmpeg),
        },
        maxBuffer: 4 * 1024 * 1024,
      },
    );
    assert.equal(audio.status, 0, audio.stderr?.toString());
    assert(audio.stdout.length > 1024);
    return audio.stdout;
  }
  assert.deepEqual(audio(original), audio(copy));
  console.log("PASS caption-only export preserves AAC bytes, VTT and duration");
}

async function main() {
  // Both npm entry points promise local rendering, even when launched from
  // a shell previously configured for a connected application.
  Object.assign(process.env, {
    VIDLASH_OFFLINE: "1",
    VIDLASH_AI_LIVE: "0",
    VIDLASH_AI_MOCK: "1",
    VIDLASH_MEDIA_LIVE: "0",
    VIDLASH_LESSON_VOICE: "",
    VIDLASH_NARRATION_DIR: "",
    VIDLASH_TRACE_EXPORT: "",
  });
  const root = await mkdtemp(path.join(tmpdir(), "vidlash-test-"));
  console.log(root);
  if (process.argv[2] === "--script") return checkScript(root);
  if (process.argv[2] !== "--matrix") {
    const duration = process.argv[3] === "60" ? 60 : 30;
    return check(sampleLesson(Number(process.argv[2] ?? 0), duration), duration, path.join(root, "lesson"));
  }
  for (const seconds of [30, 60] as const) {
    for (const [index, name] of ["rainbow", "thunder", "heat", "bread"].entries()) {
      await check(sampleLesson(index, seconds), seconds, path.join(root, name + "-" + seconds));
    }
  }
  const revised = sampleLesson(3, 30);
  revised.scenes[1].narration = "Small living yeast cells eat sugars found in the wheat dough.";
  await check(revised, 30, path.join(root, "revision"), path.join(root, "bread-30"));
  await checkRestyle(root);
  await checkScript(root);
}

async function checkScript(root: string) {
  const notes = [
    "Hold your hand between a lamp and a wall. The dark shape on the wall is your shadow.",
    "Light from the lamp travels in straight lines. Your hand blocks some of those lines, leaving part of the wall darker.",
    "Move your hand toward the lamp. Now your hand blocks a wider fan of rays.",
    "The shadow grows, even though your hand stays the same size.",
  ].join("\n\n");
  const custom = prepareLesson({ id: crypto.randomUUID(), prompt: "How shadows grow", notes, duration: 30 });
  assert(custom?.mode === "notes");
  await check(custom, 30, path.join(root, "script"));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
