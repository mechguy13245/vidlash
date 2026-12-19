/** Curated content must remain available with no model, including revisions. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prepareLesson, parseLesson } from "../lib/lessons/author";
import { collection, catalog, referenceLesson } from "../lib/lessons/references";
import { sampleIndex } from "../lib/lessons/samples";
import { questionKey } from "../lib/lessons/types";
import { findReading } from "../lib/lessons/references/search";
import { echoDiagram } from "../lib/lessons/art-echo";
import { diagram } from "../lib/lessons/art-diagrams";
import { parallelogramDiagram } from "../lib/lessons/art-parallelogram";
import { artSteps } from "../lib/lessons/art";

process.env.VIDLASH_LESSON_MODEL = "off";
const request = (prompt: string, duration: 30 | 60 = 30) => ({ id: randomUUID(), prompt, duration });
const titles = new Set<string>();
const aliases = new Set<string>();
let scenes = 0;
for (const { subject, lessons } of collection) {
  assert.deepEqual(
    catalog.find((item) => item.subject === subject)?.questions,
    lessons.map((lesson) => lesson.questions[0]),
  );
  for (const entry of lessons) {
    assert(!titles.has(entry.title));
    titles.add(entry.title);
    assert(entry.questions.length && entry.sources.length);
    for (const link of entry.sources) assert.equal(new URL(link).protocol, "https:");
    const prompt = entry.questions[0];
    for (const alias of entry.questions) {
      assert(!aliases.has(questionKey(alias)), alias);
      aliases.add(questionKey(alias));
      assert.equal(sampleIndex(alias), -1);
      assert.equal(referenceLesson(alias, 30)?.title, entry.title);
      assert.equal(referenceLesson(alias.toUpperCase().replace(/\?$/, ""), 60)?.title, entry.title);
      assert.equal(referenceLesson(alias + " Relate it to my own example.", 30), undefined);
    }
    const short = prepareLesson(request(prompt));
    const long = prepareLesson(request(prompt, 60));
    assert(short && long);
    for (const lesson of [short, long]) {
      assert.equal(lesson.mode, "reference");
      assert.deepEqual(lesson.sources, entry.sources);
      assert(lesson.scenes.length >= 5 && lesson.scenes.length <= 6);
      const words = lesson.scenes
        .map((s) => s.narration)
        .join(" ")
        .split(/\s+/).length;
      assert(
        lesson === short ? words >= 55 && words <= 90 : words >= 110 && words <= 160,
        entry.title + " " + words,
      );
      for (const [i, scene] of lesson.scenes.entries()) {
        assert(scene.heading && scene.narration && /[?!.]$/.test(scene.narration));
        const [kind, ...parts] = scene.visual.split("|");
        assert(
          parts.every((part) => part.trim() && part.length <= 38),
          scene.visual,
        );
        assert(
          (kind === "flow" && parts.length >= 2 && parts.length <= 4) ||
            (kind === "core" && parts.length >= 3 && parts.length <= 4) ||
            (kind === "compare" && parts.length === 4) ||
            /^(moon|boat|glass)\|(es|en)\|[a-z]+$/.test(scene.visual),
          scene.visual,
        );
        assert(artSteps(lesson, i) > 0);
        scenes++;
      }
    }
    assert.deepEqual(prepareLesson(request("Make it longer"), short), long);
    assert.deepEqual(prepareLesson(request("Make it shorter"), long), short);
    assert.throws(() => prepareLesson(request("Make it shorter"), short), /already at that length/);
    const edit = prepareLesson({ ...request(entry.title), notes: "A new sentence for the video." }, long);
    assert.equal(edit?.mode, "notes");
    assert.deepEqual(edit?.sources, []);
  }
}
assert(titles.size >= 15);
const example = JSON.stringify({
  title: "A valid lesson",
  scenes: ["First", "Second", "Third"].map((s) => ({ heading: s, narration: s + " sentence.", visual: "" })),
});
for (const ending of ["]}", "}}"]) {
  assert.deepEqual(parseLesson(example.slice(0, -3) + ending), parseLesson(example));
}
assert.throws(() => parseLesson(example.slice(0, -10)));
assert.throws(() => parseLesson('{"title":"Bad","scenes":[{}]}'));
console.log(
  "PASS",
  titles.size,
  "sourced lessons,",
  aliases.size,
  "unique questions,",
  scenes,
  "scenes at both lengths, revisions and malformed JSON checks",
);

assert.equal(prepareLesson(request("1/2 > 2/3"))?.mode, "calculated");
for (const text of [
  "How does an elevator move between floors?",
  "What makes two rows of metal teeth lock together?",
  "Describe how area and perimeter relate to each other in a square.",
  "Why do clouds form from water vapor in cold air?",
  "Compare three apples with half a dozen pears",
  "Why is the Earth round?",
  "How much does a sheet of paper weigh?",
]) {
  assert.equal(findReading(text), undefined, text);
}
assert.match(findReading("What happens when sunlight hits rain to form a rainbow?")?.title ?? "", /rainbow/i);
assert.match(
  findReading("Teach me about overtones and the fundamental frequency of a violin")?.title ?? "",
  /note/i,
);
assert.match(
  findReading("Describe how evaporation turns liquid water into vapor.", true)?.title ?? "",
  /water/i,
);
console.log("PASS relevant and unrelated reading selection");

const area = "Why is the area of a parallelogram base times height?";
assert.equal(findReading("How does slant affect the area of a parallelogram?")?.title, referenceLesson(area, 60)?.title);
for (const duration of [30, 60] as const) {
  const { scenes } = referenceLesson(area, duration)!;
  const drawings = scenes.map((scene, i) => diagram(scene, i).join(""));
  assert.match(scenes[1].narration, /upper left corner.*perpendicular meets the base/i);
  assert.match(scenes[4].narration, /both drops miss the base/i);
  assert.match(drawings[1], />90°</);
  // A congruent copy of the left triangle ends exactly six units to its right.
  const triangle = "M0 300L200 0V300Z";
  assert.equal(drawings[2].split(triangle).length - 1, 2);
  assert(drawings[2].includes(`translate(600 0) rotate(0) scale(1)"><path d="${triangle}"`));
  assert.match(drawings[3], />6 × 3 = 18 square units</);
  assert.match(drawings[4], />Base × perpendicular height</);
  const changed = { ...scenes[1], narration: "The upper right corner sits over the base." };
  assert.equal(parallelogramDiagram(changed, 1), undefined);
  assert.equal(parallelogramDiagram({ ...scenes[1], visual: "" }, 1), undefined);
}
console.log("PASS perpendicular cut, triangle translation and edited scene fallback");

const longQuestion = "How do plants get the water they need to grow?";
const titled = prepareLesson({
  ...request(longQuestion + " Add an example and make the tone suitable for children in primary school."),
  notes: "Roots collect water from the soil.",
});
assert.equal(titled?.title, longQuestion);
assert.equal(titled?.scenes[0].heading, longQuestion);

assert.match(echoDiagram("A voice travels across a canyon.")?.join("") ?? "", /Sound travels/);
assert.match(echoDiagram("Some sound reflects back from a cliff.")?.join("") ?? "", /Reflected sound/);
assert.match(echoDiagram("The returning sound creates a delayed echo.")?.join("") ?? "", /Delay/);
assert.match(
  echoDiagram("A farther cliff makes the sound travel back later.")?.join("") ?? "",
  /Longer delay/,
);
for (const line of [
  "Use the echo command to print sound.",
  "The mirror reflects light.",
  "A server responds to echo requests.",
  "A falling rock makes a sound.",
])
  assert.equal(echoDiagram(line), undefined);
console.log("PASS complete question titles, echo diagram stages and unrelated prompts");
