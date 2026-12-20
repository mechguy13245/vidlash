/** Rebuild the public homepage MP4s from prepared examples and a local voice pack only. */
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rename, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { RenderInternals } from "@remotion/renderer";
import { readWave } from "../../lib/lessons/media-speech";
import { renderLesson } from "../../lib/lessons/render";
import { sampleLesson } from "../../lib/lessons/samples";
import { EXAMPLES } from "../../lib/lessons/types";

async function build() {
  delete process.env.VIDLASH_LESSON_VOICE;
  const pack = process.env.VIDLASH_NARRATION_DIR;
  if (!pack) throw Error("Set VIDLASH_NARRATION_DIR to a complete local narration pack.");
  const lessons = EXAMPLES.map((_, i) => sampleLesson(i, 30));
  for (const lesson of lessons) {
    for (const scene of lesson.scenes) {
      const key = createHash("sha256").update(scene.narration).digest("hex") + ".wav";
      const { rate } = readWave(await readFile(join(pack, key)));
      if (rate !== 24000) throw Error("Expected 24 kHz audio for " + scene.heading);
    }
  }
  const ffmpeg = RenderInternals.getExecutablePath({
    type: "ffmpeg",
    binariesDirectory: null,
    logLevel: "error",
    indent: false,
  });
  const dest = resolve("public/lesson-previews");
  await mkdir(dest, { recursive: true });
  await mkdir(".vidlash", { recursive: true });
  const temp = await mkdtemp(resolve(".vidlash/previews-"));
  try {
    for (const [i, lesson] of lessons.entries()) {
      const dir = join(temp, String(i));
      await mkdir(dir);
      await renderLesson(lesson, dir, async () => {}, 30);
      await promisify(execFile)(
        ffmpeg,
        [
          "-v",
          "error",
          "-nostdin",
          "-i",
          join(dir, "video.mp4"),
          "-vf",
          "scale=720:1280:flags=lanczos",
          "-c:v",
          "libx264",
          "-crf",
          "21",
          "-preset",
          "fast",
          "-threads",
          "3",
          "-c:a",
          "copy",
          "-movflags",
          "+faststart",
          "-map_metadata",
          "-1",
          join(temp, i + ".mp4"),
        ],
        {
          env: {
            DYLD_LIBRARY_PATH: dirname(ffmpeg),
            LD_LIBRARY_PATH: dirname(ffmpeg),
            PATH: process.env.PATH,
            NODE_ENV: process.env.NODE_ENV,
          },
        },
      );
      await promisify(execFile)(
        ffmpeg,
        [
          "-v", "error", "-nostdin", "-ss", "1.4", "-i", join(temp, i + ".mp4"),
          "-frames:v", "1", "-vf", "scale=360:640:flags=lanczos",
          "-c:v", "mjpeg", "-q:v", "4", "-update", "1", join(temp, i + ".jpg"),
        ],
        { env: { ...process.env, DYLD_LIBRARY_PATH: dirname(ffmpeg), LD_LIBRARY_PATH: dirname(ffmpeg) } },
      );
    }
    for (const i of lessons.keys()) {
      for (const ext of [".mp4", ".jpg"]) await rename(join(temp, i + ext), join(dest, i + ext));
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

build().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
