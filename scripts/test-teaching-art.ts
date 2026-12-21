/** Run with node --import tsx scripts/test-teaching-art.ts */
import assert from "node:assert/strict";
import sharp from "sharp";
import { artSteps, sceneArt } from "../lib/lessons/art";
import { conceptName, diagram } from "../lib/lessons/art-diagrams";
import { teachingDiagram } from "../lib/lessons/art-teaching";
import { illustrated } from "../lib/lessons/references/illustrated";
import type { Lesson } from "../lib/lessons/types";

const scene = (visual: string) => ({ visual, heading: "Look closely", narration: "What do you notice?" });
const lesson = (visual: string): Lesson => ({
  scenes: [scene(visual)], mode: "notes", sources: [], title: "Example",
});
const layers = (visual: string) => diagram(scene(visual));
const labels = (visual: string) =>
  Array.from(layers(visual).join("").matchAll(/<text [^>]*>([^<]*)<\/text>/g), m => m[1]);

for (let total = 2; total <= 12; total++) {
  for (let eaten = 0; eaten <= total; eaten++) {
    const visual = `pizza|${total}|${eaten}|`;
    const left = total - eaten;
    const numbers = Array.from({ length: left }, (_, i) => String(i + 1));
    assert.deepEqual(labels(visual + "count"), [...numbers, String(left)]);
    assert.deepEqual(labels(visual + "remove"), [`${total} − ${eaten} = ?`]);
    for (const phase of ["all", "check"])
      assert.deepEqual(labels(visual + phase), [...numbers, `${total} − ${eaten} = ${left}`]);
  }
}

for (const visual of [
  "pizza|1|1|whole", "pizza|13|3|all", "pizza|8|9|count", "pizza|8|-3|all",
  "pizza|8|03|all", "pizza|8.5|3|whole", "pizza|8|3|all|extra", "pizza|8|3|<image>",
  "moon|en|unknown", "glass|<image>|close", "boat|en|balance|extra", "boat|de|balance",
]) {
  const [kind, ...parts] = visual.split("|");
  assert.equal(teachingDiagram(kind, parts), undefined, visual);
}

const long = "When a listener tries to follow a spoken explanation, a copy of the same words cut off halfway through can be distracting.";
assert.doesNotMatch(diagram({ ...scene(""), narration: long }).join(""), /<text|…/);
assert.deepEqual(labels("moon|en|light"), ["Earth", "Sun", "Moon", "Horizon", "Sunlight", "Reflected", "light"]);
assert.deepEqual(labels("glass|en|close"), ["Water vapor", "Drops outside"]);
assert.deepEqual(labels("boat|es|displace"), ["Agua desplazada"]);
assert.deepEqual(labels("boat|es|balance"), ["Peso", "Empuje"]);
assert.deepEqual(labels("boat|en|balance"), ["Weight", "Buoyancy"]);

// Steps of a flow or cycle are numbered, including pictured steps. Parts of
// one idea and the two sides of a comparison are never ranked.
const numbers = (visual: string) => labels(visual).filter(text => /^\d\d$/.test(text));
const neutral = "M0 -36L36 0L0 36L-36 0Z";
const heart = 'd="M0 46C-22 31';
for (const visual of ["core|Friendship|Shared time|Trust", "core|Grief|Meaning varies|Feelings remain",
  "compare|Risk|Possible loss|Reward|Possible gain", "compare|Puppy photo|Dog|Bicycle photo|No dog"]) {
  assert.deepEqual(numbers(visual), [], visual);
}
assert(layers("compare|Risk|Possible loss|Reward|Possible gain").join("").includes(neutral));
assert(layers("core|Friendship|Shared time|Trust").join("").includes("M0 -31V3L22 15"), "keep the clock");
assert.deepEqual(numbers("flow|Wait thirty seconds|Check again"), ["01", "02"]);
assert.deepEqual(numbers("flow|Search for dog|Puppy photo"), ["01", "02"]);
assert.deepEqual(numbers("flow|Remember it|Retell it|Share it"), ["01", "02", "03"]);
assert.deepEqual(numbers("cycle|Plan|Talk it over|Decide|Act"), ["01", "02", "03", "04"]);
for (const [text, name] of [
  ["Deep care", "care"], ["Heartbreak", "grief"], ["Losing a close friend", "grief"], ["Talk it through", "conversation"],
  ["Ask for help", "support"], ["Their decision", "choice"], ["Trust", "safety"], ["Set boundaries", "boundary"],
  ["Daily routine", "routine"], ["Back home", "home"], ["Friends", "family"], ["Moderation", "balance"],
  ["Feel connected", "connection"], ["Retirement", "work"], ["Judgments", "thought"], ["You", "person"],
]) assert.equal(conceptName(text), name, text);
// A picture of a negated or reversed concept reads as its affirmative, and
// open word stems would match their opposites.
for (const text of ["Stopping care", "Care less", "Lose connection", "No support", "Can't talk", "Without friends",
  "Feeling lonely", "Careless", "Helpless", "Homeless", "Unsafe", "Possible loss", "Hearing loss", "What kind", "Whole fair"]) {
  assert.equal(conceptName(text), undefined, text);
}
const count = (visual: string, marker: string) => layers(visual).join("").split(marker).length - 1;
assert.equal(count("compare|Stopping care|Not required|Continuing care|Still possible", heart), 1);
// A feature never lends its concept to the case it describes.
assert.equal(count("compare|Detachment|Immune to emotional pain|Care|May feel pain", heart), 1);
// Words that only look like science terms keep their own meaning.
assert.equal(count("core|Neural pathways|Heartbreak activates pain signals|Injury fires pain signals", "M0 -52v104"), 0);
assert.equal(count("core|Neural pathways|Heartbreak activates pain signals|Injury fires pain signals", heart), 1);
assert.equal(count("flow|Initial reaction|Pause", "M-32 27L7 -27L36 28Z"), 0);
assert.equal(count("flow|Chemical reaction|Gas", "M-32 27L7 -27L36 28Z"), 1);
assert.equal(count("flow|Support network|Calls", "M-28 -17L-14 -7L-28 4"), 0);
assert.equal(count("flow|Lost interest|Withdraw", 'height="92"'), 0);
assert.equal(count("flow|Interest rate|Pay it off", 'height="92"'), 1);

// Both arrows must arrive in the same layer, share an axis, and point in
// opposite directions with equal lengths. A weight label alone isn't enough.
function forceLength(visual: string) {
  const forces = layers(visual)[1];
  const arrows = Array.from(forces.matchAll(/translate\((\d+) \d+\) rotate\((-?\d+)\).*?d="M0 0H([\d.]+)"/g));
  assert.equal(arrows.length, 2);
  assert.equal(arrows[0][1], arrows[1][1]);
  assert.deepEqual(arrows.map(a => Number(a[2])), [90, -90]);
  assert.equal(arrows[0][3], arrows[1][3]);
  return Number(arrows[0][3]);
}
assert(forceLength("boat|es|cargo") > forceLength("boat|es|balance"));

// Sample the cheese on *each* wedge of the actual PNG. This catches slices
// left visible behind the right answer or erased from the wrong side.
async function checkPizza(visual: string, total: number, visible: number, step?: number) {
  const png = await sceneArt(lesson(visual), 0, step);
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < total; i++) {
    const angle = 2 * Math.PI * (i + .5) / total;
    const x = Math.round(540 + 300 * Math.sin(angle));
    const y = Math.round(466 - 300 * Math.cos(angle));
    const start = (y * info.width + x) * info.channels;
    const [red, green, blue] = data.subarray(start, start + 3);
    assert.equal(red > 200 && green > 145 && blue < 110, i < visible, `${visual} step ${step} slice ${i + 1}`);
  }
}

async function main() {
  await checkPizza("pizza|8|3|whole", 8, 8);
  for (let i = 0; i <= 3; i++) await checkPizza("pizza|8|3|remove", 8, 8 - i, i);
  for (const phase of ["count", "check", "all"]) await checkPizza("pizza|8|3|" + phase, 8, 5);
  await checkPizza("pizza|2|1|all", 2, 1);
  await checkPizza("pizza|12|12|all", 12, 0);
  await checkPizza("pizza|12|0|all", 12, 12);

  const shots = illustrated.flatMap(entry => entry.scenes.map(row => row[3]));
  for (const tag of shots) {
    const [kind, ...parts] = tag.split("|");
    if (["glass", "boat", "moon"].includes(kind)) assert(teachingDiagram(kind, parts), tag);
    const draft = lesson(tag);
    const count = artSteps(draft, 0);
    assert(count >= 2, tag);
    const pictures = await Promise.all(Array.from({ length: count }, (_, i) => sceneArt(draft, 0, i)));
    for (let i = 1; i < count; i++)
      assert(!pictures[i - 1].equals(pictures[i]), `${tag} layer ${i}`);
  }
  console.log("PASS countable subtraction, daytime Moon, condensation, balanced forces, caption-only fallback, numbered steps and unranked concept marks");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
