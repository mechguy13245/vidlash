import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { VIDEO_TEMPLATES, DEFAULT_TEMPLATE, TEMPLATE_IDS } from "../lib/lessons/templates";
import { frames, HEIGHT, WIDTH } from "../lib/lessons/media-frames";
import { storyFilm } from "../lib/lessons/motion-story-template";
import type { Cue } from "../lib/lessons/media-speech";
import { storySample } from "../lib/lessons/story-sample";
import { type Lesson, type StoryPlan, validateStoryPlan } from "../lib/lessons/types";

const lesson: Lesson = {
  title: "A ball in motion",
  mode: "generated",
  template: "story",
  theme: "teal",
  sources: [],
  scenes: [
    { heading: "Watch the ball", narration: "Will the ball move? Wait. Wait. Pick it up.", visual: "flow|Ball on floor|Pick it up" },
    { heading: "Open your hand", narration: "Open your hand. The ball drops and rolls.", visual: "core|Ball in hand|Open your hand|Ball drops" },
    { heading: "Watch the floor", narration: "It rolls along the floor.", visual: "compare|Before|Ball on floor|After|Ball rolls on floor" },
  ],
};
const plan = {
  version: 1,
  subjectId: "ball",
  openingQuestion: "Will the ball move?",
  finalAnswer: "It rolls along the floor.",
  beats: [
    { scene: 0, subjectId: "ball", initialState: "Ball on floor", action: "observe", result: "Ball on floor", viewpoint: "context", spokenPhrase: "Wait" },
    { scene: 0, subjectId: "ball", initialState: "Ball on floor", action: "approach", result: "Ball in hand", viewpoint: "context", spokenPhrase: "Wait" },
    { scene: 1, subjectId: "ball", initialState: "Ball in hand", action: "reveal", result: "Ball drops", viewpoint: "detail", spokenPhrase: "The ball drops" },
    { scene: 2, subjectId: "ball", initialState: "Ball drops", action: "return", result: "Ball rolls on floor", viewpoint: "context", spokenPhrase: "rolls along the floor" },
  ],
} satisfies StoryPlan;
const planned = { ...lesson, storyPlan: plan };

function clock(item: Lesson) {
  return item.scenes.map(({ narration }) => ({
    frames: 156,
    cues: [{ text: narration, start: 0, end: 138 }],
    words: narration.split(/\s+/).map((text, i): Cue => ({ text, start: i * 13, end: i * 13 + 10 })),
  }));
}

async function firstFrame(item: Lesson, style: "classic" | "pop") {
  let poster: Buffer | undefined;
  const parts: Buffer[] = [];
  for await (const part of frames(item, clock(item), async pixels => { poster = pixels; }, async () => {}, style)) {
    parts.push(part);
    if (parts.length === 3) break;
  }
  assert(poster);
  assert.equal(poster.length, WIDTH * HEIGHT * 3);
  assert(poster.equals(Buffer.concat(parts)));
  assert.deepEqual(parts.map(part => part.length), [316, 1080, 524].map(height => height * WIDTH * 3));
  return parts;
}

async function main() {
  assert.equal(DEFAULT_TEMPLATE, "classic");
  assert.deepEqual(VIDEO_TEMPLATES.map(card => card.id).sort(), [...TEMPLATE_IDS].sort());
  for (const [i, card] of VIDEO_TEMPLATES.entries()) {
    if (i) assert(VIDEO_TEMPLATES[i - 1].trendRank >= card.trendRank);
    await Promise.all([".mp4", ".jpg"].map(ext => access("public" + card.preview + ext)));
  }
  const abstract = { ...lesson, scenes: lesson.scenes.map(scene => ({
    ...scene, heading: "A choice", narration: "What could change?", visual: "core|Judgment|Impression|Response",
  })) };
  const narrator = storyFilm(abstract, clock(abstract))![0]!(100);
  assert.match(narrator, /Judgment/);
  assert.doesNotMatch(narrator, /NaN|Infinity/);
  assert.deepEqual(validateStoryPlan(plan, lesson.scenes), plan);
  const pictures = storyFilm(planned, clock(lesson))!;
  const [first, second, third] = pictures;
  assert(first && second && third);
  assert.match(first(0), />Will the ball move\?<.*>Ball on floor</);
  assert.match(first(0), /r="133"/, "the ball is in frame immediately");
  assert.doesNotMatch(first(64), />Ball in hand</, "the first repeated cue must not trigger the second beat");
  assert.match(first(77), />Ball in hand</);
  assert.equal(first(155), second(0), "the unchanged state and viewpoint survive a cut");
  assert.doesNotMatch(second(38), />Ball drops</);
  assert.match(second(58), />Ball drops</);
  assert.equal(second(155), third(0), "the revealed state survives until the next spoken action");
  assert.match(third(155), />Ball rolls on floor</);
  assert.equal(third(137), third(155), "hold the result once the return move finishes");

  const generic = storyFilm(lesson, clock(lesson))!;
  const [setup, release, compare] = generic;
  assert(setup && release && compare);
  assert.match(setup(0), />Ball on floor</);
  assert.doesNotMatch(setup(49), />Pick it up</);
  assert.match(setup(118), />Pick it up</);
  assert.match(release(155), />Ball in hand<.*>Open your hand<.*>Ball drops</);
  assert.match(compare(155), />Before<.*>Ball on floor<.*>After<.*>Ball rolls<.*>on floor</);
  assert.equal(storyFilm({ ...lesson, template: "classic" }, clock(lesson)), undefined);
  assert.equal(storyFilm({ ...lesson, template: undefined }, clock(lesson)), undefined);
  assert.equal(storyFilm({ ...planned, storyPlan: { ...plan, finalAnswer: "It floats away." } }, clock(lesson)), undefined);
  const protectedShots = storyFilm(planned, clock(lesson), [false, true, false])!;
  assert.equal(protectedShots[1], undefined);
  assert.equal(protectedShots[2]?.(155), third(155));
  const choice = {
    ...lesson,
    scenes: lesson.scenes.map((scene, i) => i === 1 ? { ...scene, visual: "choice|Drops|Floats" } : scene),
  };
  assert.equal(storyFilm(choice, clock(choice)), undefined);
  const measured = {
    ...lesson,
    scenes: [{ heading: "Length", narration: "One pencil is longer.", visual: "compare|Pencil A|3 cm|Pencil B|8 cm" }],
  };
  assert.equal(storyFilm(measured, clock(measured)), undefined);

  for (const duration of [30, 60] as const) {
    const river = storySample("How do hydroelectric dams work?", duration)!;
    const timing = clock(river).map(v => ({ ...v, words: undefined }));
    const film = storyFilm(river, timing)!;
    assert.equal(film.length, duration === 60 ? 6 : 5);
    assert.match(film[3]!(128), /id="glow"/);
    assert.match(film[4]!(155), /opacity="1"><circle cx="845" cy="752"/);
    const edited = { ...river, scenes: river.scenes.map((scene, i) => i === 3 ? { ...scene, narration: "A new example." } : scene) };
    assert.doesNotMatch(storyFilm(edited, timing)?.[3]?.(128) ?? "", /id="glow"/);
    for (const shot of film) for (const f of [0, 65, 155]) assert.doesNotMatch(shot!(f), /NaN|Infinity/);
  }
  assert.equal(storySample("How do dams affect salmon?", 60), undefined);

  const sample = storySample("Stoicism in one text message", 30)!;
  const samplePictures = storyFilm(sample, clock(sample))!;
  assert.match(samplePictures[0]!(0), />Your work is sloppy\.</);
  assert.match(samplePictures.at(-1)!(155), /Which part needs work\?/);

  const [normal, pop, classic, legacy] = await Promise.all([
    firstFrame(planned, "classic"), firstFrame(planned, "pop"),
    firstFrame({ ...lesson, template: "classic" }, "classic"),
    firstFrame({ ...lesson, template: undefined }, "classic"),
  ]);
  assert(normal[0].equals(pop[0]) && normal[1].equals(pop[1]), "caption restyling retains the portrait");
  assert(!normal[2].equals(pop[2]), "caption restyling reaches the shared caption band");
  assert(!normal[1].equals(classic[1]), "story uses a different visual system");
  assert(classic.every((part, i) => part.equals(legacy[i])), "classic and legacy frames are identical");
  console.log("PASS story continuity, spoken reveals, specialized fallbacks, curated phone, and caption composition");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
