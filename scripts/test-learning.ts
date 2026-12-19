import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
import { mock } from "node:test";
import { prepareLesson, RequestBody, writeLesson } from "../lib/lessons/author";
import { consistencyIssue } from "../lib/lessons/consistency";
import { spanishNarration } from "../lib/lessons/media-speech";
import { timedSteps } from "../lib/lessons/motion";
import { pizzaProblem, cardinal } from "../lib/lessons/subtraction";
import { lessonIssues } from "../lib/lessons/messages";
import type { Lesson } from "../lib/lessons/types";

process.env.VIDLASH_LESSON_MODEL = "off";
const request = (prompt: string, notes?: string) => ({ id: randomUUID(), prompt, duration: 30 as const, notes });
const read = (lesson: Lesson) => lesson.scenes.map(s => s.narration).join("\n");
const from = (prompt: string, notes?: string, parent?: Lesson) => prepareLesson(request(prompt, notes), parent)!;
const pizza = "A pizza has 8 slices. I eat 3. Show my child a picture of the pizza and how many slices are left.";
assert.match(read(from(pizza)), /Eight minus three is five\. Five slices are left\.$/);
for (let total = 2; total <= 12; total++) {
  for (let removed = 0; removed <= total; removed++) {
    const prompt = "A pizza has " + cardinal[total] + " slices and I ate " + cardinal[removed] + ". How many slices are left?";
    for (const duration of [30, 60] as const) {
      const result = prepareLesson({ ...request(prompt), duration })!;
      assert.equal(result.mode, "calculated");
      assert.equal(result.scenes.at(-1)!.visual, "pizza|" + total + "|" + removed + "|check");
      assert(read(result).toLowerCase().includes(cardinal[total] + " minus " + cardinal[removed] + " is " + cardinal[total - removed] + "."));
    }
  }
}
for (const wrong of [
  "A pizza has 8 slices. I eat 3. Then put 2 back. How many are left?",
  "A pizza has 8 slices. I eat 3 and my brother eats the rest. How many are left?",
  "A pizza has 8 slices. I eat 3. How many slices did I eat?",
  "I have 8 pizza slices. I ate 3 apples. How many slices are left?",
  "A pizza has 4 slices. I eat 5. How many slices are left?",
  "A pizza has 4 slices. I eat 1.5. How many are left?",
  "A pizza has 8 slices. I eat 3. What fraction is left?",
  "A pizza has 8 slices. We each eat 3. How many are left?",
]) assert.equal(pizzaProblem(wrong), undefined, wrong);
const script = "Start with a pizza cut into eight equal slices.\nEat three slices. Count what is left. One, two, three, four, five.\nEight minus three is five. There are five slices left.";
const notes = from("How many slices are left?", script);
assert.equal(read(notes), script);
assert.deepEqual(notes.scenes.map(s => s.visual), ["pizza|8|3|whole", "pizza|8|3|count", "pizza|8|3|check"]);
assert(!from("Pizza", script.replace("Eat three", "Eat two"), notes).scenes.some(s => s.visual.startsWith("pizza|")));
assert.deepEqual(timedSteps("pizza|5|3|count",
  [{ text: "One,", start: 54, end: 70 }, { text: "two.", start: 70, end: 85 }], [0, 15, 30, 45], 90), [0, 54, 70, 85]);

const daytime = "Why can I see the Moon during the day?";
const sky = from(daytime + " Explain it to a 9-year-old with a simple drawing.");
assert.deepEqual(sky, from(daytime + " Explain it to a nine-year-old with a simple drawing."));
assert.match(read(sky), /horizon[\s\S]+reflects[\s\S]+stands out/);
assert.equal(sky.sources.length, 1);
const correction = "The Moon does not stay up all day. Explain that we see reflected sunlight when the Moon is above our horizon. Draw the Sun, Earth and Moon, not a list of words.";
assert.deepEqual(from(correction, undefined, from("Daytime Moon Mystery", "The Moon stays up all day.")), sky);
const moonScript = "The Moon can be above our horizon during the day.\nSunlight reflects from the Moon toward our eyes.";
const suppliedMoon = from("A daytime Moon", moonScript);
for (const ask of [
  "Draw the Moon above the horizon and explain reflected sunlight in the picture. Keep the original script unchanged.",
  "Draw the Moon above the horizon and explain reflected sunlight in the picture. Do not rewrite my narration.",
]) {
  const pictureEdit = from(ask, undefined, suppliedMoon);
  assert.equal(read(pictureEdit), moonScript);
  assert.equal(pictureEdit.mode, "notes");
  assert.deepEqual(pictureEdit.scenes[0], suppliedMoon.scenes[0]);
  assert.deepEqual(pictureEdit.scenes[1], { ...suppliedMoon.scenes[1], visual: "moon|en|horizon" });
  assert.throws(() => from(ask, undefined, pictureEdit), { message: lessonIssues.sameDrawing });
}
assert.throws(() => from(daytime + " Explain its changing distance from Earth."), /Custom questions/);
const spanish = from("¿Por qué flotan los barcos? Explícalo en español.");
assert.match(read(spanish), /en reposo, el empuje equilibra su peso/);
assert.doesNotMatch(read(spanish), /kilo|kg|\d/);
assert(spanishNarration(read(spanish)));
assert(spanishNarration("El Sol calienta la Tierra."));
assert(spanishNarration("¡Hola, mundo!"));
assert(!spanishNarration(read(from("Why does a boat float?"))));
assert.equal(RequestBody.parse(request("AI")).prompt, "AI");
assert.equal(from("AI").mode, "reference");
assert(!RequestBody.safeParse(request("X")).success);
assert(!RequestBody.safeParse({...request("AI"), visualOnly:true}).success);

const text = "Why do water droplets appear on the outside of a cold glass?\nWater vapor in the air cools when it touches the glass and turns into liquid drops.";
const glass = from("Condensation on a cold glass", text);
const edit = "Show the droplets forming on a cold glass in scene 2.";
const changed = from(edit, undefined, glass);
assert.equal(read(changed), text);
assert.deepEqual(changed.scenes[0], glass.scenes[0]);
assert.deepEqual(changed.scenes[1], {...glass.scenes[1], visual: "glass|en|close"});
assert.deepEqual(from(glass.title, text.replace("Why do", "When do"), changed).scenes[1], changed.scenes[1]);
for (const ask of ["Show how droplets form on a cold glass in scene 2, keep the narration unchanged.", "Show the droplets forming on a cold glass in scene 2 and don't edit the script."])
  assert.deepEqual(from(ask, undefined, glass), changed);
for (const ask of ["Show a dinosaur in scene 2.", "Change the background of scene 2 to blue.", "Draw droplets in scenes 1 and 2."])
  assert.throws(() => from(ask, undefined, glass), {message:lessonIssues.drawing});
assert.throws(() => from(edit, undefined, changed), {message:lessonIssues.sameDrawing});
console.log("PASS 176 subtraction examples, drawings, corrections, Spanish and two-character topics");

const question = "I have 8 cookies. I eat 3. How many remain?";
const correct = "Eight minus three equals five. Five cookies are left.";
assert(!consistencyIssue(question, correct));
assert(!consistencyIssue("I have 8 cookies. I eat 3 apples. How many cookies remain?", "I still have eight cookies."));
assert(!consistencyIssue("How many seconds are in a minute?", "There are sixty seconds in one minute."));
assert(consistencyIssue(question, "Eight minus three equals three. That leaves five."));
assert(consistencyIssue(question, "Eight minus three equals five. Put two back and you have seven."));
assert(consistencyIssue(question, correct, {...glass, title: "8 − 3 = 8"}));
assert(consistencyIssue("Explain motion.", "The car traveled five meters in two seconds."));
assert(consistencyIssue("A ten kilogram boat.", "The weight is 10 kg."));
assert(consistencyIssue(daytime, "The Moon stays up all day."));

async function fallback() {
  process.env.VIDLASH_LESSON_MODEL = "small";
  process.env.VIDLASH_CHAT_URL = "http://127.0.0.1:1/";
  process.env.VIDLASH_CHAT_MODEL = "fixture";
  const wrong = "You started with eight cookies on a plate and ate three. Think about what is left on the plate after you take them away. Eight minus three is five. Now put two cookies back on the plate. The new total is seven.";
  const bad = JSON.stringify({ title: "Cookies", scenes: wrong.split(/(?<=\.) /).map((narration, i) => ({ heading: "Cookies " + i, narration, visual: "" })) });
  const responses = [wrong, bad, "invalid layout"];
  const endpoint = mock.method(globalThis, "fetch", async () =>
    Response.json({ choices: [{ message: { content: responses.shift() } }] }));
  try {
    await assert.rejects(writeLesson(request(question)), { message: lessonIssues.inconsistent });
    assert.equal(endpoint.mock.callCount(), 3);
  } finally { endpoint.mock.restore(); }
  console.log("PASS rejected contradictory draft and narration fallback within the existing attempt limit");
}
fallback().catch(error => { console.error(error); process.exitCode = 1; });
