/** Run with node --import tsx scripts/test-art-recipe.ts */
import { strict as assert } from "node:assert";
import { recipeDiagram } from "../lib/lessons/art-recipe";
import { diagram } from "../lib/lessons/art-diagrams";

function render(narration: string, heading = "", visual = "") {
  return recipeDiagram({ heading, narration, visual });
}

for (let start = 1; start <= 12; start++) {
  for (let multiplier = 1; multiplier <= 12; multiplier++) {
    const total = start * multiplier;
    const cups = render(`${start} cups × ${multiplier} = ${total} cups.`);
    const people = render(`${total} people are ${multiplier} times as many as ${start} people.`);
    for (const layers of [cups, people]) {
      if (total > 12) assert.equal(layers, undefined);
      else {
        assert(layers);
        assert(layers.at(-1)?.includes(`${start} × ${multiplier} = ${total}`));
        assert.equal(layers[0].match(/<g transform=/g)?.length, start);
        assert.equal(layers[2].match(/<g transform=/g)?.length, total);
      }
    }
  }
}

assert(render("Start with two cups of milk, then multiplying two cups by four gives eight cups."));
assert(render("Eight guests are twice as many as four diners."));
assert(render("The recipe needs four cups for three people."));
assert(render("Find the amount for eight people.", "A recipe for four people uses two cups of milk"));
assert.equal(render("Two people need three cups.", "", "flow|Water|Stir"), undefined);
for (const text of [
  "Four cups by two equals eight cups.", "Multiply four cups by two to get nine cups.",
  "Multiply two cups of milk by three to get six cups of flour.",
  "Six cups are three times as many as two people.", "A cup of water for six people.",
  "Six people do not need nine cups.", "Four cups for two people or three people.",
  "Three cups for two people each.", "Four people need roughly two cups.",
  "Mix 1.5 cups for two people.", "Use 1/2 cup for two people.",
  "Is three cups for two people enough?", "Six people are learning to sing.",
]) assert.equal(render(text), undefined, text);
console.log("PASS recipe grouping, arithmetic, presentation bounds and ambiguous quantities");

const comparison = (a: string, b: string) =>
  diagram({ heading: "Compare", narration: "Measure the strips.", visual: `compare|A|${a}|B|${b}` });
const strips = comparison("ten centimetres", "1 cm");
assert.equal(strips.length, 2);
assert.match(strips[0], /width="840" height="35"/);
assert.match(strips[1], /width="84" height="35"/);
assert.match(comparison("1mm", "20 millimeters")[0], /width="42" height="35"/);
for (const value of ["1 mm", "0 cm", "21 cm", "01 cm", "about 1 cm", "-1 cm", "1.5 cm", "1 to 3 cm"]) {
  assert(!comparison(value, "10 cm").join("").includes('width="932" height="135"'), value);
}
console.log("PASS shared ruler scale and fallback for mixed units, ranges and ambiguous quantities");
