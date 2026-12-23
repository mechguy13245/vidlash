/** No writer, renderer or service required. Run node --import tsx scripts/test-fractions.ts */
import assert from "node:assert/strict";
import { fractionDiagram } from "../lib/lessons/art-fractions";
import { compareFractions } from "../lib/lessons/fractions";

const m1 = "Show a beginner how to decide which is larger, three quarters or two thirds, with identical pizzas.";
const stages = ["whole", "parts", "top", "bottom", "compare", "difference"];

function lesson(prompt: string, duration: 30 | 60 = 30) {
  const value = compareFractions(prompt, duration);
  assert(value, "Expected a comparison for " + prompt);
  assert.equal(value.mode, "calculated");
  assert.equal(value.scenes.length, 6);
  return value;
}

for (const duration of [30, 60] as const) {
  const example = lesson(m1, duration);
  const spoken = example.scenes.map((s) => s.narration).join(" ");
  assert.match(spoken, /identical pizzas/i);
  assert.match(spoken, /three quarters equals nine twelfths/i);
  assert.match(spoken, /two thirds equals eight twelfths/i);
  assert.match(spoken, /nine twelfths exceeds eight twelfths/i);
  assert.match(spoken, /three quarters is larger than two thirds/i);
  assert.match(spoken, /one extra slice/i);
  assert.match(example.scenes[5].heading, /1\/12/);
  assert.match(example.scenes[5].narration, /You get one extra slice(?: out of twelve)? with three quarters\. (?:Start with equal wholes\. )?Match slice sizes, then count\.$/);
  assert(!/\d/.test(spoken));
  const words = spoken.split(/\s+/).length;
  assert(duration === 30 ? words >= 58 && words <= 78 : words >= 120 && words <= 165);
  if (duration === 60) {
    assert.match(spoken, /common denominator/);
    assert.match(spoken, /numerators/);
  }
  assert.deepEqual(
    example.scenes.map((s) => s.visual),
    stages.map((stage) => "fraction|3|4|2|3|" + stage),
  );
  assert.deepEqual(example, lesson(m1, duration));

  const close = lesson("Which is smaller, 18/19 or 19/20, with identical pizzas?", duration).scenes;
  assert.match(close[0].narration, /identical pizzas/);
  assert.match(close[2].narration, /three hundred sixty out of three hundred eighty/);
  assert.match(close[3].narration, /three hundred sixty-one out of three hundred eighty/);
  assert.match(close[4].narration, /Eighteen nineteenths is smaller than nineteen twentieths/);
  assert.match(close[5].narration, /one slice out of three hundred eighty\. Match slice sizes, then count\.$/);

  const tie = lesson("Are four sixteenths and five twentieths equivalent?", duration).scenes;
  for (const i of [2, 3]) assert.match(tie[i].narration, /twenty out of eighty/);
  assert.match(tie[4].narration, /Four sixteenths equals five twentieths/);
  assert.match(tie[5].narration, /same amount\. Match piece sizes, then count\.$/);
}

const examples = [
  ["Which is larger, one half or three eighths?", "1/2 > 3/8", "One half is larger than three eighths."],
  ["Compare two-thirds with three-fourths.", "2/3 < 3/4", "Three quarters is larger than two thirds."],
  ["Is 2/3 bigger than 3/4?", "2/3 < 3/4", "Three quarters is larger than two thirds."],
  ["What's bigger, 2/5 or 1/3?", "2/5 > 1/3", "Two fifths is larger than one third."],
  ["Are ½ and 2/4 equivalent?", "1/2 = 2/4", "One half equals two quarters."],
  ["Which is smaller: ⅝ or ⅔?", "5/8 < 2/3", "Five eighths is smaller than two thirds."],
  [
    "Compare three over five and 5 / 10 using a common denominator.",
    "3/5 > 5/10",
    "Three fifths is larger than five tenths.",
  ],
  [
    "Is half a pizza less than one third of an identical pizza?",
    "1/2 > 1/3",
    "One third is smaller than one half.",
  ],
  ["4/7 vs. 5/7", "4/7 < 5/7", "Five sevenths is larger than four sevenths."],
  ["Which is greater: a quarter or a half?", "1/4 < 1/2", "One half is larger than one quarter."],
  [
    "How do I compare the fractions 7/12 and 8/15?",
    "7/12 > 8/15",
    "Thirty-five sixtieths exceeds thirty-two sixtieths.",
  ],
  ["Is 17/20 = 17/20?", "17/20 = 17/20", "Seventeen twentieths equals seventeen twentieths."],
  ["Why is one‐eighth smaller than three‐eighths?", "1/8 < 3/8", "One eighth is smaller than three eighths."],
  ["Two ninths or one third, which is larger?", "2/9 < 1/3", "One third is larger than two ninths."],
  [
    "Which fraction is greater, 3⁄8 or 5⁄12? Explain why.",
    "3/8 < 5/12",
    "Five twelfths is larger than three eighths.",
  ],
  ["Is 7/11 greater than one half?", "7/11 > 1/2", "Fourteen twenty-seconds exceeds eleven twenty-seconds."],
  ["Compare 1/11 and 1/13.", "1/11 > 1/13", "One eleventh is larger than one thirteenth."],
];
for (const [prompt, heading, answer] of examples) {
  const scene = lesson(prompt).scenes[4];
  assert.equal(scene.heading, heading, prompt);
  assert(scene.narration.includes(answer), scene.narration);
}

// The shortcut must never reinterpret the question by discarding a quantity,
// another operation, different whole, or constraint it does not understand.
for (const prompt of [
  "",
  "What is a fraction?",
  "Add 3/4 and 2/3.",
  "3/4 and 2/3",
  "Simplify 3/4 and 2/3.",
  "What is 3/4 of 2/3?",
  "Compare 1/2, 1/3, and 1/4.",
  "Compare one and a half and one third.",
  "Compare 1½ with 3/4.",
  "Compare 1 1/3 and 4/5.",
  "Compare 3/2 with 1/2.",
  "Compare 1/0 and 3/4.",
  "Compare 0/8 and 1/4.",
  "Compare -1/3 and 1/2.",
  "Compare a/4 and 1/2.",
  "Is 1.5/6 greater than 1/4?",
  "Is 3/4 equal to 75%?",
  "Is 3/4 of a small pizza more than 2/3 of a large pizza?",
  "Which is greater, 3/4 of a pizza or 2/3 of a pie?",
  "Compare 1/2 of two pizzas and 2/3 of a pizza.",
  "Which is larger, 3/4 of 12 or 2/3 of 24?",
  "Compare 3/4 and 2/3 using different sized pizzas.",
  "Compare 3/4 and 2/3 without a common denominator.",
  "Compare 1/2 and 1/3 then add them.",
  "Compare 3/4 and 2/3 using decimal notation.",
  "Compare 1/21 and 1/2.",
  "Compare 4/16 and -5/20.",
  "Compare 4/16 of a cake with 5/20 of a pie.",
  "Compare 1/11 and 1/13 as decimals.",
])
  assert.equal(compareFractions(prompt, 30), undefined, prompt);

function drawing(n: number, d: number, m: number, e: number, phase: string) {
  const layers = fractionDiagram([n, d, m, e, phase].map(String));
  assert(layers, `Missing ${phase} drawing for ${n}/${d} vs ${m}/${e}`);
  return layers;
}

function labels(layer: string) {
  return Array.from(layer.matchAll(/<text [^>]*>([^<]+)<\/text>/g), (match) => match[1]).join(" ");
}

// Multiplication and comparison labels must remain exact even when the gap
// is too small to judge by eye. The bar cuts still represent the input.
assert.equal(labels(drawing(18, 19, 19, 20, "top")[1]), "18 19 × 20 20 = 360 380");
assert.equal(labels(drawing(18, 19, 19, 20, "bottom")[1]), "19 20 × 19 19 = 361 380");
assert.equal(labels(drawing(18, 19, 19, 20, "compare")[2]), "360/380 &lt; 361/380");
assert.equal(labels(drawing(19, 20, 18, 19, "compare")[2]), "361/380 &gt; 360/380");
assert.equal(labels(drawing(18, 19, 19, 20, "difference")[1]), "Gap = 1/380");
assert.equal(labels(drawing(4, 16, 5, 20, "compare")[2]), "20/80 = 20/80");
assert.equal(labels(drawing(4, 16, 5, 20, "difference")[1]), "Same amount");
assert.equal(fractionDiagram(["1", "98", "1", "99", "compare"]), undefined);
assert.equal(fractionDiagram(["-1", "19", "1", "20", "compare"]), undefined);

function cuts(svg: string) {
  return (svg.match(/<path d="M[\d.]+ [\d.]+v[\d.]+"/g) ?? []).sort();
}

assert.equal(cuts(drawing(7, 12, 8, 15, "compare").join("")).length, 2 * (60 - 1));

// Independently find the first shared multiple by counting and establish the
// result by cross products, including unreduced fractions and reversed order.
let total = 0;
for (let d = 2; d <= 20; d++) {
  for (let e = 2; e <= 20; e++) {
    let common = 1;
    while (common % d || common % e) common++;
    if (common > 60) {
      const original = cuts(drawing(1, d, 1, e, "parts").join(""));
      assert.equal(original.length, d - 1 + e - 1);
      for (const phase of ["top", "bottom", "common", "align", "compare", "difference"]) {
        assert.deepEqual(cuts(drawing(1, d, 1, e, phase).join("")), original);
      }
    }
    for (let n = 1; n < d; n++) {
      for (let m = 1; m < e; m++) {
        const a = n + "/" + d;
        const b = m + "/" + e;
        const prompt = a + " vs " + b;
        const expected = n * e === m * d ? "=" : n * e > m * d ? ">" : "<";
        const left = (common * n) / d;
        const right = (common * m) / e;
        for (const duration of [30, 60] as const) {
          const { scenes } = lesson(prompt, duration);
          assert.equal(scenes[4].heading, [a, expected, b].join(" "));
          assert(scenes[2].heading.includes(left + "/" + common));
          assert(scenes[3].heading.includes(right + "/" + common));
          assert(scenes[5].heading.includes(left === right ? "equal share" : Math.abs(left - right) + "/" + common));
          for (const [i, scene] of scenes.entries()) {
            assert.equal(scene.visual, ["fraction", n, d, m, e, stages[i]].join("|"));
            assert(!/undefined|NaN|\d|[$]/.test(scene.narration), scene.narration);
          }
          const words = scenes.map((s) => s.narration).join(" ").split(/\s+/).length;
          assert(duration === 30 ? words >= 58 && words <= 78 : words >= 120 && words <= 165, prompt);
          if (common > 60) {
            for (const i of [2, 3]) assert.match(scenes[i].narration, /out of/);
          }
        }
        total++;
      }
    }
  }
}
assert.equal(total, 36_100);
console.log("Fraction lessons passed both durations, diagrams, unsupported prompts and", total, "ordered comparisons.");
