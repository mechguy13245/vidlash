/** Check caption ink in each decoded export at phone width, including animation frames.
 * Run with node --import tsx scripts/check-lesson-captions.ts path/to/video.mp4 ...
 */
import { strict as assert } from "node:assert";
import { spawn } from "node:child_process";
import { once } from "node:events";
import path from "node:path";
import { RenderInternals } from "@remotion/renderer";

const ffmpeg = RenderInternals.getExecutablePath({
  type: "ffmpeg",
  binariesDirectory: null,
  logLevel: "error",
  indent: false,
});
const width = 270,
  height = 480;
const bytes = width * height * 3;

function inspect(frame: Buffer, index: number) {
  // Each caption layer uses a solid background. Ignore compression noise
  // and the single scanline at the artwork boundary after downsampling.
  const reference = (455 * width + 20) * 3;
  let visible = false;
  for (let y = 350; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = (y * width + x) * 3;
      if (
        Math.abs(frame[pixel] - frame[reference]) <= 45 &&
        Math.abs(frame[pixel + 1] - frame[reference + 1]) <= 45 &&
        Math.abs(frame[pixel + 2] - frame[reference + 2]) <= 45
      )
        continue;
      if (x < 21 || x > 234 || y < 353 || y > 406)
        throw Error(`Frame ${index} contains caption ink outside its margins at (${x}, ${y}).`);
      visible = true;
    }
  }
  assert(visible, "Blank caption on frame " + index);
}

async function check(file: string) {
  const dir = path.dirname(ffmpeg);
  const child = spawn(
    ffmpeg,
    [
      "-v",
      "error",
      "-nostdin",
      "-xerror",
      "-i",
      path.resolve(file),
      "-vf",
      "scale=270:480:flags=area",
      "-an",
      "-threads",
      "2",
      "-c:v",
      "rawvideo",
      "-pix_fmt",
      "rgb24",
      "-f",
      "image2pipe",
      "-",
    ],
    {
      stdio: ["ignore", "pipe", "inherit"],
      env: { NODE_ENV: process.env.NODE_ENV, DYLD_LIBRARY_PATH: dir, LD_LIBRARY_PATH: dir },
      timeout: 180_000,
    },
  );
  const closed = once(child, "close");
  let count = 0,
    used = 0;
  const frame = Buffer.allocUnsafe(bytes);
  try {
    for await (const chunk of child.stdout) {
      for (let start = 0; start < chunk.length;) {
        const n = chunk.copy(frame, used, start, start + Math.min(bytes - used, chunk.length - start));
        start += n;
        used += n;
        if (used === bytes) {
          inspect(frame, count++);
          used = 0;
        }
      }
    }
    const [code] = await closed;
    assert.equal(code, 0, "Failed to decode " + path.basename(file));
    assert(count > 0 && !used, "Incomplete frame stream");
    return count;
  } finally {
    if (child.exitCode === null) child.kill();
  }
}

async function main() {
  const paths = process.argv.slice(2);
  if (!paths.length) throw Error("Supply one or more portrait lesson MP4 files.");
  let total = 0;
  for (const file of paths) total += await check(file);
  console.log("PASS decoded caption margins across", total, "frames in", paths.length, "videos");
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
