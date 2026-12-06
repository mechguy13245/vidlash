import "server-only";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile, readFile, copyFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import type { CaptionStyle, Word } from "@/lib/canvas/types";

const run = promisify(execFile);

/**
 * Final 9:16 render with FFmpeg (no lip-sync, by product decision: see
 * docs/build-plan.md §10). Each scene is a still image with light motion (slow
 * push-in; character shots also bob gently), its voice track, and burned-in
 * word-by-word captions. Scenes are encoded separately and joined losslessly.
 */
export type RenderScene = {
  image: string;
  audio: string | null;
  words: Word[];
  /** Spoken length; the scene lasts this plus pauseAfter. */
  seconds: number;
  pauseAfterMs: number;
  emphasis: string[];
  /** Big text shown from frame one (used on the hook). */
  title?: string;
  showCharacter: boolean;
};

const W = 1080;
const H = 1920;
const FPS = 30;

function ffmpegPath() {
  // ffmpeg-static exports the absolute path of its bundled binary.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const p = require("ffmpeg-static") as string | null;
  if (!p) throw new Error("ffmpeg binary not available on this platform");
  return p;
}

const FONT_DIR = path.join(process.cwd(), "assets", "fonts");

const STYLES: Record<CaptionStyle, { perPage: number; size: number; upper: boolean; highlight: boolean }> = {
  pop: { perPage: 3, size: 92, upper: true, highlight: true },
  hormozi: { perPage: 2, size: 112, upper: true, highlight: true },
  minimal: { perPage: 6, size: 64, upper: false, highlight: false },
};

function assTime(t: number) {
  const cs = Math.max(0, Math.round(t * 100));
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const s = Math.floor((cs % 6000) / 100);
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}`;
}

const escapeAss = (s: string) => s.replace(/\\/g, "").replace(/[{}]/g, "").replace(/\n/g, " ");

/** ASS subtitles: pages of 2–6 words, the spoken word highlighted, keywords in brand red. */
export function captionsAss(scene: RenderScene, style: CaptionStyle) {
  const st = STYLES[style];
  const emphasis = new Set(scene.emphasis.flatMap((e) => e.toLowerCase().split(/\s+/)));
  const clean = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}']/gu, "");
  const words = scene.words.map((w) => ({ ...w, text: st.upper ? w.text.toUpperCase() : w.text }));
  const lines: string[] = [];
  for (let i = 0; i < words.length; i += st.perPage) {
    const page = words.slice(i, i + st.perPage);
    const pageEnd = (words[i + st.perPage]?.start ?? page[page.length - 1].end + 0.25) - 0.01;
    page.forEach((w, j) => {
      const start = j === 0 ? w.start : w.start;
      const end = j === page.length - 1 ? pageEnd : page[j + 1].start;
      const text = page
        .map((p, k) => {
          const isKey = emphasis.has(clean(p.text));
          const colour = k === j && st.highlight ? "&H0000D7FF&" : isKey ? "&H003A20C8&" : "&H00FFFFFF&";
          return `{\\c${colour}}${escapeAss(p.text)}`;
        })
        .join(" ");
      lines.push(`Dialogue: 0,${assTime(start)},${assTime(end)},Caption,,0,0,0,,${text}`);
    });
  }
  if (scene.title) {
    lines.push(`Dialogue: 1,${assTime(0)},${assTime(Math.min(scene.seconds, 3.2))},Title,,0,0,0,,${escapeAss(scene.title.toUpperCase())}`);
  }
  return `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Caption,Archivo Black,${st.size},&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,7,3,2,70,70,560,1
Style: Title,Archivo Black,84,&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,3,18,0,8,80,80,220,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${lines.join("\n")}
`;
}

async function download(url: string, file: string) {
  if (url.startsWith("data:")) {
    await writeFile(file, Buffer.from(url.slice(url.indexOf(",") + 1), "base64"));
    return;
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not download ${url.slice(0, 80)} (${res.status})`);
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
}

/** Renders the scenes to one MP4 and returns its bytes. */
export async function renderVideo(scenes: RenderScene[], captionStyle: CaptionStyle): Promise<{ mp4: Buffer; seconds: number }> {
  const ffmpeg = ffmpegPath();
  const dir = await mkdtemp(path.join(tmpdir(), "vidlash-render-"));
  try {
    await copyFile(path.join(FONT_DIR, "ArchivoBlack-Regular.ttf"), path.join(dir, "ArchivoBlack-Regular.ttf"));
    let total = 0;
    const parts: string[] = [];
    for (const [i, scene] of scenes.entries()) {
      const dur = Math.max(1.5, scene.seconds + scene.pauseAfterMs / 1000);
      total += dur;
      const img = `img${i}`;
      await download(scene.image, path.join(dir, img));
      const audioArgs = scene.audio
        ? (await download(scene.audio, path.join(dir, `aud${i}`)), ["-i", `aud${i}`])
        : ["-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo"];
      await writeFile(path.join(dir, `cap${i}.ass`), captionsAss({ ...scene, seconds: dur }, captionStyle));
      const frames = Math.ceil(dur * FPS);
      // Push in from 100% to ~108% over the scene; character shots also bob a few pixels.
      const zoom = `1+0.08*on/${frames}`;
      const bob = scene.showCharacter ? `+14*sin(on/${FPS / 1.6})` : "";
      const video = [
        `scale=${W * 1.25}:${H * 1.25}:force_original_aspect_ratio=increase`,
        `crop=${W * 1.25}:${H * 1.25}`,
        `zoompan=z='${zoom}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)${bob}':d=1:s=${W}x${H}:fps=${FPS}`,
        `subtitles=cap${i}.ass:fontsdir=.`,
        "format=yuv420p",
      ].join(",");
      const out = `part${i}.mp4`;
      await run(
        ffmpeg,
        [
          "-y", "-loglevel", "error",
          "-loop", "1", "-framerate", String(FPS), "-i", img,
          ...audioArgs,
          "-filter_complex", `[0:v]${video}[v];[1:a]aresample=44100,aformat=channel_layouts=stereo,apad[a]`,
          "-map", "[v]", "-map", "[a]",
          "-t", dur.toFixed(3),
          "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-r", String(FPS),
          "-c:a", "aac", "-b:a", "160k", "-ar", "44100", "-ac", "2",
          out,
        ],
        { cwd: dir, maxBuffer: 16 * 1024 * 1024 },
      );
      parts.push(out);
    }
    await writeFile(path.join(dir, "list.txt"), parts.map((p) => `file '${p}'`).join("\n"));
    await run(ffmpeg, ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", "list.txt", "-c", "copy", "-movflags", "+faststart", "final.mp4"], { cwd: dir });
    return { mp4: await readFile(path.join(dir, "final.mp4")), seconds: total };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
