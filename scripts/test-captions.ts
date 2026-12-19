/** Run with npm run test:captions. All recordings here are synthetic. */
import { strict as assert } from "node:assert";
import { captionPages, captionStyles, createCaptionRenderer, defaultCaptionStyle } from "../lib/lessons/captions";
import { normalizeCaptionStyle } from "../lib/lessons/caption-styles";
import { escapeText } from "../lib/lessons/art-tools";
import { FPS } from "../lib/lessons/media-speech";

const voice = {
  frames: 142,
  cues: [
    { start: 0, end: 24, text: "Up go" },
    { start: 24, end: 106, text: "The faster beam reaches you." },
    { start: 106, end: 142, text: "Which one?" },
  ],
};
const original = structuredClone(voice);
assert.equal(normalizeCaptionStyle(undefined), defaultCaptionStyle);
assert.equal(normalizeCaptionStyle("unsafe"), defaultCaptionStyle);
assert.equal(escapeText("<g> & \0\uD800\uFFFE"), "&lt;g&gt; &amp; ");

// No dropped, duplicated or overlapping words. Every sidecar boundary
// survives a new page grouping, including a short residual word.
for (const style of captionStyles) {
  const pages = captionPages(voice, style);
  assert.equal(style === "classic", pages.length === voice.cues.length);
  const words = pages.flatMap(p => p.tokens);
  assert.equal(words.map(w => w.text).join(" "), voice.cues.map(c => c.text).join(" "));
  for (const sequence of [pages, words]) {
    let cursor = 0;
    for (const { start, end } of sequence) {
      assert.equal(start, cursor);
      assert(end > start);
      cursor = end;
    }
    assert.equal(cursor, voice.frames);
  }
  for (const cue of voice.cues) assert(pages.some(page => page.start === cue.start));
}
assert.deepEqual(voice, original);
for(const style of captionStyles){
  const split=captionPages({cues:[{start:0,end:50,text:"Hold the corner of the map"}]},style);
  assert(split.every(p=>(p.end-p.start)>=.8*FPS));
  assert.equal(split.flatMap(p=>p.tokens).map(t=>t.text).join(" "),"Hold the corner of the map");
}

// Two equal words separated by a pause. The scene ends with silent padding.
const bytes = 24000 * 2 / FPS;
const pcm = Buffer.alloc(60 * bytes);
pcm.fill(31, 0, 8 * bytes);
pcm.fill(31, 14 * bytes, 22 * bytes);
const cues = [{ start: 0, end: 60, text: "Up go" }];
assert.equal(captionPages({ cues, pcm, rate: 24000 }, "pop")[0].tokens[1].start, 14);
assert.equal(captionPages({ cues }, "pop")[0].tokens[1].start, 30);

const background = "#1d1438";
const rgb = Buffer.from(background.slice(1), "hex");
const accents = { pop: 0xceff58, marker: 0x7132cf, classic: 0x070b14 };

// Inspect the raw RGB output, including the shadow, not just the text model.
function bounds(pixels: Buffer, accent: number) {
  assert.equal(pixels.length, 1080 * 524 * 3);
  let left = 1080, right = 0, top = 524, bottom = 0, sum = 0, count = 0;
  const rows = new Set<number>();
  const columns = new Set<number>();
  for (let i = 0; i < pixels.length; i += 3) {
    if (pixels[i] === rgb[0] && pixels[i + 1] === rgb[1] && pixels[i + 2] === rgb[2]) continue;
    const x = i / 3 % 1080;
    const y = Math.floor(i / (3 * 1080));
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    rows.add(y);
    columns.add(x);
    if (pixels.readUIntBE(i, 3) === accent) { sum += x; count++; }
  }
  assert(count > 0, "Style accent is absent");
  assert(left >= 94 && right <= 929 && top >= 26 && bottom <= 221, JSON.stringify({ left, right, top, bottom }));
  return { center: sum / count, emptyRows: bottom - top + 1 - rows.size, emptyColumns: right - left + 1 - columns.size };
}

async function check() {
  for (const style of captionStyles) {
    const accent = accents[style];
    const render = createCaptionRenderer(voice, style, background);
    const first = bounds(await render(1), accent);
    const next = bounds(await render(12), accent);
    if (style === "classic") assert.deepEqual(first, next);
    else {
      assert(first.center < 512 && next.center > 512, "The highlight must follow the current word");
      assert(first.emptyColumns >= 6 && next.emptyColumns >= 6, "Leave space between words at full emphasis");
    }
    assert.equal(await render(19), await render(20), "Identical holds must reuse one raster");
    const blank = await render(voice.frames);
    assert(blank.equals(Buffer.alloc(1080 * 524 * 3, rgb)), "The end frame is exclusive");
    for (const text of ["WWWWWWW WWWWWWW WWWWWWW WWWWWWW", "W".repeat(64), "Été… 6 < 7 & 7 > 6.", "</text><g>"]) {
      const renderWide = createCaptionRenderer({ cues: [{ start: 0, end: 30, text }] }, style, background);
      const page = bounds(await renderWide(1), accent);
      if (text.startsWith("W")) assert(page.emptyRows >= 2, "Two lines should have a clear gap");
    }
  }
  assert.deepEqual(voice, original);
for(const style of captionStyles){
  const split=captionPages({cues:[{start:0,end:50,text:"Hold the corner of the map"}]},style);
  assert(split.every(p=>(p.end-p.start)>=.8*FPS));
  assert.equal(split.flatMap(p=>p.tokens).map(t=>t.text).join(" "),"Hold the corner of the map");
}
  console.log("PASS Remotion page timing, pause handling, style accents, safe bounds and escaped captions");
}

check().catch(error => { console.error(error); process.exitCode = 1; });
