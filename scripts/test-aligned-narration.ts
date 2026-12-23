/** node --conditions=react-server --import tsx --test scripts/test-aligned-narration.ts */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { createArtifactService, type ArtifactBlobStore } from "../lib/lessons/artifacts";
import { originalTiming } from "../lib/lessons/caption-retime";
import { captionPages } from "../lib/lessons/captions";
import {
  LESSON_WORD_TIMING_FILE, MAX_WORD_TIMING_BYTES, REQUIRED_LESSON_ARTIFACTS, lessonArtifactPrefix, validateArtifactManifest,
  type ArtifactManifest,
} from "../lib/lessons/connected-types";
import { recordVoices, webVtt } from "../lib/lessons/media-speech";
import { parseNarrationWords } from "../lib/lessons/narration-timing";
import { renderLesson } from "../lib/lessons/render";
import type { Lesson } from "../lib/lessons/types";

const narration = "A quiet moment. Then we try.";
const words = [
  { text: "A", start: .01, end: .02 },
  { text: "quiet", start: .1, end: .42 },
  { text: "moment.", start: .47, end: .73 },
  { text: "Then", start: 1.2, end: 1.42 },
  { text: "we", start: 1.49, end: 1.7 },
  { text: "try.", start: 1.99, end: 2 },
];
const lesson: Lesson = {
  title: "A fixture", mode: "notes", sources: [],
  scenes: [{ heading: "A quiet moment", narration, visual: "flow|Quiet|Try" }],
};

function wave() {
  const samples = 48000;
  const file = Buffer.alloc(44 + samples * 2);
  file.write("RIFF", 0);
  file.writeUInt32LE(file.length - 8, 4);
  file.write("WAVEfmt ", 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(1, 22);
  file.writeUInt32LE(24000, 24);
  file.writeUInt32LE(48000, 28);
  file.writeUInt16LE(2, 32);
  file.writeUInt16LE(16, 34);
  file.write("data", 36);
  file.writeUInt32LE(samples * 2, 40);
  for (let index = 0; index < samples; index++) file.writeInt16LE(Math.round(3200 * Math.sin(index / 20)), 44 + index * 2);
  return file;
}

test("alignment requires matching words, finite ordered timing, and audio bounds", () => {
  assert.deepEqual(parseNarrationWords(narration, { version: 1, words }, 2), words);
  for (const invalid of [
    [], words.slice(1), [...words.slice(0, -1), { ...words[5], text: "try" }],
    [{ ...words[0], end: Number.NaN }, ...words.slice(1)],
    [{ ...words[0], start: -.1 }, ...words.slice(1)],
    [{ ...words[0], end: .11 }, ...words.slice(1)],
    [...words.slice(0, -1), { ...words[5], end: 2.001 }],
  ]) assert.throws(() => parseNarrationWords(narration, { version: 1, words: invalid }, 2));
});

test("the aligned pack controls word boundaries and survives exact-audio caption revisions", async () => {
  const temp = await mkdtemp(path.join(tmpdir(), "aligned-narration-"));
  const original = path.join(temp, "original"), revision = path.join(temp, "revision");
  const key = createHash("sha256").update(narration).digest("hex");
  const timing = path.join(temp, key + ".timing.json");
  const previous = Object.fromEntries(["VIDLASH_REQUIRE_ALIGNED_NARRATION", "VIDLASH_NARRATION_DIR"]
    .map(key => [key, process.env[key]]));
  try {
    process.env.VIDLASH_REQUIRE_ALIGNED_NARRATION = "1";
    process.env.VIDLASH_NARRATION_DIR = temp;
    await writeFile(path.join(temp, key + ".wav"), wave());
    await assert.rejects(recordVoices(lesson, temp, 30), /prepared narration is incomplete/);
    await writeFile(timing, JSON.stringify({ version: 1, words: words.slice(0, -1) }));
    await assert.rejects(recordVoices(lesson, temp, 30), /prepared narration is incomplete/);
    await writeFile(timing, JSON.stringify({ version: 1, words }));
    const [voice] = await recordVoices(lesson, temp, 30);
    assert.deepEqual(voice.words?.map(({ start, end }) => [start, end]), [
      [0, 1], [3, 13], [14, 22], [36, 43], [45, 51], [59, 60],
    ]);
    for (const style of ["pop", "marker", "classic"] as const) {
      const pages = captionPages(voice, style);
      assert.deepEqual(pages.flatMap(p => p.tokens), voice.words);
      assert(pages.every((page, i) => i === 0 || pages[i - 1].end <= page.start));
    }
    assert.deepEqual(originalTiming(lesson, webVtt([voice])), [{ frames: voice.frames, cues: voice.cues }]);
    await mkdir(original);
    await mkdir(revision);
    const before = await renderLesson(lesson, original, async () => {}, 30);
    const artifact = await readFile(path.join(original, LESSON_WORD_TIMING_FILE));
    assert.deepEqual(JSON.parse(artifact.toString("utf8")).scenes[0].words, voice.words);
    await rm(timing);
    const after = await renderLesson(lesson, revision, async () => {}, 30, original, "classic", true);
    assert.deepEqual(after, before);
    assert.deepEqual(await readFile(path.join(revision, LESSON_WORD_TIMING_FILE)), artifact);
    assert.deepEqual(await readFile(path.join(revision, "captions.vtt")), await readFile(path.join(original, "captions.vtt")));
    delete process.env.VIDLASH_REQUIRE_ALIGNED_NARRATION;
    const [local] = await recordVoices(lesson, temp, 30);
    assert.equal(local.words, undefined);
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await rm(temp, { recursive: true, force: true });
  }
});

test("word timings are a size-limited private optional artifact", async () => {
  const attempt = "11111111-1111-4111-8111-111111111111";
  const prefix = lessonArtifactPrefix(attempt);
  const manifest: ArtifactManifest = Object.fromEntries(Object.entries(REQUIRED_LESSON_ARTIFACTS).map(([name, contentType]) =>
    [name, { pathname: prefix + name, contentType, size: 1 }]));
  assert.deepEqual(validateArtifactManifest(attempt, manifest), manifest);
  const wordTiming = { pathname: prefix + LESSON_WORD_TIMING_FILE, contentType: "application/json", size: 100 };
  manifest[LESSON_WORD_TIMING_FILE] = wordTiming;
  assert.deepEqual(validateArtifactManifest(attempt, manifest), manifest);
  const service = createArtifactService({} as ArtifactBlobStore);
  await assert.rejects(service.readLessonArtifact(new Request("https://example.test/"), manifest, LESSON_WORD_TIMING_FILE), /File not found/);
  await assert.rejects(service.readLessonArtifact(null, manifest, LESSON_WORD_TIMING_FILE), /File not found/);
  wordTiming.size = MAX_WORD_TIMING_BYTES + 1;
  assert.throws(() => validateArtifactManifest(attempt, manifest), /Oversized/);
});
