/** Revoice the English gallery clips from the public preview fixture exports. */
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, promisify } from "node:util";
import { RenderInternals } from "@remotion/renderer";
import { featuredPreviews, morePreviews } from "../../lib/lesson-previews";
import { originalTiming } from "../../lib/lessons/caption-retime";
import { FPS } from "../../lib/lessons/media-speech";
import { renderLesson, PREVIEW_WIDTH, PREVIEW_HEIGHT } from "../../lib/lessons/render";
import { sampleLesson } from "../../lib/lessons/samples";
import { parseLessonRenderRequest } from "../../lib/lessons/sandbox-protocol";
import type { Lesson } from "../../lib/lessons/types";

const run = promisify(execFile);
const englishIds = new Set([...featuredPreviews, ...morePreviews]
  .filter(preview => preview.language !== "es").map(preview => preview.id));
const numberId = /^[0-3]$/;
const closures: Partial<Record<string, string>> = {
  "0": "A friend standing farther away sees light from a different set of drops.",
  "daytime-moon": "On your next clear afternoon, see whether you can spot the Moon before sunset.",
  "condensation": "Even a sealed cold bottle gets wet outside because that water comes from the air.",
};

const usage = `node --conditions=react-server --import tsx scripts/quality/refresh-demo-narration.ts \\
  --fixtures <gallery JSON and VTT directory> --samples <numbered preview export directory> \\
  --output <new staging directory>

Use --check to verify transcripts without rendering or making TTS requests.
Use --only <id> to select English demos. Repeat --only for multiple IDs.
Numbered previews use preview-<id>/captions.vtt under --samples.
Named previews use <id>.json and <id>.vtt under --fixtures.
The output directory must be outside the public directory.
Rendering requires the usual hosted narration settings in the process environment.`;

function addClosure(id: string, lesson: Lesson): Lesson {
  const closure = closures[id];
  if (!closure) return lesson;
  return {
    ...lesson,
    scenes: lesson.scenes.map((scene, index) => index === lesson.scenes.length - 1
      ? { ...scene, narration: scene.narration + " " + closure }
      : scene),
  };
}

async function loadDemo(id: string, sources: { fixtures?: string; samples?: string }) {
  const number = numberId.test(id);
  const directory = number ? sources.samples : sources.fixtures;
  if (!directory) throw new Error(number ? "Set --samples for numbered previews." : "Set --fixtures for named previews.");
  const fixture = number
    ? { lesson: sampleLesson(Number(id), 30), duration: 30, captionStyle: "pop" }
    : JSON.parse(await readFile(path.join(directory, id + ".json"), "utf8"));
  const { lesson, duration, captionStyle } = parseLessonRenderRequest({
    attemptId: randomUUID(), lesson: fixture.lesson, duration: fixture.duration, captionStyle: fixture.captionStyle,
  });
  const captions = await readFile(path.join(directory, number ? `preview-${id}/captions.vtt` : id + ".vtt"), "utf8");
  originalTiming(lesson, captions);
  return { id, lesson: addClosure(id, lesson), duration, captionStyle };
}

function binary(type: "ffmpeg" | "ffprobe") {
  const file = RenderInternals.getExecutablePath({ type, binariesDirectory: null, logLevel: "error", indent: false });
  const library = path.dirname(file);
  return (args: string[]) => run(file, args, {
    env: { DYLD_LIBRARY_PATH: library, LD_LIBRARY_PATH: library, PATH: process.env.PATH, NODE_ENV: process.env.NODE_ENV },
    timeout: 120_000,
  });
}

function restoreEnvironment(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

async function renderDemo(demo: Awaited<ReturnType<typeof loadDemo>>, working: string, output: string) {
  const { id, lesson, duration, captionStyle } = demo;
  const { prepareHostedNarration } = await import("../../lib/media/hosted-narration");
  const files = await prepareHostedNarration(lesson, { signal: AbortSignal.timeout(300_000) });
  if (!files?.length) throw new Error("Hosted narration is unavailable for preview " + id + ".");
  const directory = path.join(working, id);
  const pack = path.join(directory, "narration");
  await mkdir(pack, { recursive: true, mode: 0o700 });
  for (const { name, bytes } of files) {
    if (!/^[0-9a-f]{64}\.(wav|timing\.json)$/.test(name)) throw new Error("Invalid hosted narration file name.");
    await writeFile(path.join(pack, name), bytes, { mode: 0o600, flag: "wx" });
  }
  const savedDirectory = process.env.VIDLASH_NARRATION_DIR;
  const savedRequirement = process.env.VIDLASH_REQUIRE_ALIGNED_NARRATION;
  try {
    process.env.VIDLASH_NARRATION_DIR = pack;
    process.env.VIDLASH_REQUIRE_ALIGNED_NARRATION = "1";
    await renderLesson(lesson, directory, async () => {}, duration, undefined, captionStyle);
  } finally {
    restoreEnvironment("VIDLASH_NARRATION_DIR", savedDirectory);
    restoreEnvironment("VIDLASH_REQUIRE_ALIGNED_NARRATION", savedRequirement);
  }
  const vtt = path.join(directory, "captions.vtt");
  const timing = originalTiming(lesson, await readFile(vtt, "utf8"));
  const captionsEnd = timing.reduce((frames, scene) => frames + scene.frames, 0) / FPS;
  const ffmpeg = binary("ffmpeg");
  const videoFile = path.join(output, id + ".mp4");
  await ffmpeg([
    "-v", "error", "-nostdin", "-i", path.join(directory, "video.mp4"),
    "-vf", `scale=${PREVIEW_WIDTH}:${PREVIEW_HEIGHT}:flags=lanczos`, "-c:v", "libx264", "-crf", "21",
    "-preset", "fast", "-threads", "3", "-c:a", "copy", "-movflags", "+faststart",
    "-map_metadata", "-1", videoFile,
  ]);
  const { stdout } = await binary("ffprobe")([
    "-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,duration,avg_frame_rate,sample_rate,channels",
    "-of", "json", videoFile,
  ]);
  const streams = JSON.parse(stdout).streams as Record<string, string | number>[];
  const video = streams.find(stream => stream.codec_type === "video");
  const audio = streams.find(stream => stream.codec_type === "audio");
  if (video?.codec_name !== "h264" || video.width !== PREVIEW_WIDTH || video.height !== PREVIEW_HEIGHT ||
      video.avg_frame_rate !== `${FPS}/1` || !(Math.abs(Number(video.duration) - captionsEnd) <= 0.075) ||
      audio?.codec_name !== "aac" || audio.sample_rate !== "48000" || audio.channels !== 2 ||
      !(Math.abs(Number(audio.duration) - captionsEnd) <= 0.075)) {
    throw new Error("Video and captions did not pass playback checks for preview " + id + ".");
  }
  await ffmpeg([
    "-v", "error", "-nostdin", "-ss", "1.4", "-i", videoFile,
    "-frames:v", "1", "-vf", "scale=360:640:flags=lanczos",
    "-c:v", "mjpeg", "-q:v", "4", "-update", "1", path.join(output, id + ".jpg"),
  ]);
  await copyFile(vtt, path.join(output, id + ".vtt"));
  console.log(`Rendered ${id} (${captionsEnd.toFixed(1)}s)`);
}

async function main() {
  const { values } = parseArgs({ options: {
    fixtures: { type: "string" }, samples: { type: "string" }, output: { type: "string" },
    only: { type: "string", multiple: true }, check: { type: "boolean" }, help: { type: "boolean" },
  } });
  if (values.help) {
    console.log(usage);
    return;
  }
  if (!values.check && !values.output) throw new Error("Set --output to a new staging directory or use --check.");
  const ids = values.only ? [...new Set(values.only)] : [...englishIds];
  for (const id of ids) {
    if (!englishIds.has(id)) throw new Error("Choose an English gallery clip. Spanish is excluded.");
  }
  const demos = await Promise.all(ids.map(id => loadDemo(id, values)));
  if (values.check) {
    console.log(`Verified original captions and lesson fixtures for ${ids.join(", ")}`);
    return;
  }

  const requested = path.resolve(values.output!);
  const outputParent = await realpath(path.dirname(requested));
  const output = path.join(outputParent, path.basename(requested));
  const publicDir = await realpath(fileURLToPath(new URL("../../public", import.meta.url)));
  if (output === publicDir || output.startsWith(publicDir + path.sep)) {
    throw new Error("Choose a staging directory outside public.");
  }
  const working = await mkdtemp(path.join(tmpdir(), "vidlash-demo-refresh-"));
  try {
    const staged = path.join(working, "output");
    await mkdir(staged);
    await mkdir(output, { mode: 0o700 });
    try {
      for (const demo of demos) await renderDemo(demo, working, staged);
      for (const id of ids) {
        for (const extension of [".mp4", ".jpg", ".vtt"]) {
          await copyFile(path.join(staged, id + extension), path.join(output, id + extension), constants.COPYFILE_EXCL);
        }
      }
    } catch (error) {
      await rm(output, { recursive: true, force: true });
      throw error;
    }
    console.log(`Staged ${ids.length} English previews in ${output}`);
  } finally {
    await rm(working, { recursive: true, force: true });
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : "Could not refresh the gallery previews.");
  process.exitCode = 1;
});
