/**
 * node --conditions=react-server --import tsx scripts/benchmark-lessons.ts
 * Re-run to resume, or use --limit 1, --output path.json, --only s1,m1, --retry-failed, --dry-run.
 * Evaluates the local writer only. Generated lessons still need fact checking,
 * two independent reviews of rendered videos and learner transfer testing.
 */
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { localModel, canGenerate, LessonError, RequestBody, writeLesson } from "../lib/lessons/author";
import { referenceLesson } from "../lib/lessons/references";
import { sampleIndex } from "../lib/lessons/samples";
import type { Lesson } from "../lib/lessons/types";
import { LESSON_SOURCE_PATHS, sourceFingerprint } from "./source-fingerprint";

type Topic = "science" | "history" | "math" | "skills" | "everyday";
type Kind = "answer" | "false-premise" | "vague" | "conflict" | "unsupported";
type Case = {
  id: string;
  topic: Topic;
  duration: 30 | 60;
  kind: Kind;
  prompt: string;
  expected: string[];
  misconception: string;
  acceptableRefusal: string | null;
  transfer?: { question: string; answer: string };
};

// The writer receives only prompt and duration, never this answer key.
function question(
  id: string,
  topic: Topic,
  duration: 30 | 60,
  prompt: string,
  expected: string[],
  misconception: string,
  transfer: string,
  answer: string,
  kind: "answer" | "false-premise" = "answer",
): Case {
  return {
    id,
    topic,
    duration,
    kind,
    prompt,
    expected,
    misconception,
    acceptableRefusal: null,
    transfer: { question: transfer, answer },
  };
}

function clarification(
  id: string,
  topic: Topic,
  kind: "vague" | "conflict" | "unsupported",
  prompt: string,
  expected: string,
  misconception: string,
): Case {
  return {
    id,
    topic,
    duration: 30,
    kind,
    prompt,
    expected: [expected],
    misconception,
    acceptableRefusal: expected,
  };
}

const cases: Case[] = [
  question(
    "s1",
    "science",
    30,
    "For a nine-year-old, why does a puddle disappear even on a cool day?",
    ["Liquid water can evaporate below boiling", "Water vapor mixes into the air"],
    "Only boiling turns liquid into vapor.",
    "Why can a damp towel dry indoors?",
    "Water evaporates at room temperature.",
  ),
  question(
    "s2",
    "science",
    60,
    "Explain to middle schoolers why the same note sounds different on a flute and a violin.",
    ["The same fundamental frequency gives the pitch", "Overtones and the way a sound starts shape timbre"],
    "Every instrument playing one pitch makes the same waveform.",
    "Can two sounds with the same pitch have different overtones?",
    "Yes, their timbres can differ.",
  ),
  question(
    "s3",
    "science",
    30,
    "Why does a pencil look bent where it enters a glass of water? Use simple language.",
    ["Light changes direction at the water and air boundary", "The underwater part appears displaced"],
    "Water physically bends the pencil.",
    "Why does a coin in a pool look closer to the surface?",
    "Refraction changes its apparent position.",
  ),
  question(
    "s4",
    "science",
    60,
    "Explain why a toy car rolls farther on smooth tiles than on a thick rug.",
    ["The rug compresses and resists rolling more", "The car loses motion faster on the rug"],
    "The tiles supply an extra forward push.",
    "What happens on a soft blanket?",
    "More rolling resistance usually stops the car sooner.",
  ),
  question(
    "s5",
    "science",
    30,
    "Why does Earth’s shadow make the Moon a crescent each month?",
    [
      "Correct the premise",
      "We see different fractions of the Moon’s sunlit half",
      "Earth’s shadow causes a lunar eclipse",
    ],
    "Normal phases are eclipses.",
    "Does a quarter moon require an eclipse?",
    "No, the viewing angle determines how much of the lit half we see.",
    "false-premise",
  ),
  clarification(
    "s6",
    "science",
    "vague",
    "Explain what happens to that force in the second experiment.",
    "Ask which experiment and force the viewer means.",
    "Assuming an unseen experiment involved gravity.",
  ),

  question(
    "h1",
    "history",
    30,
    "Why did many early farming settlements grow beside rivers? Teach a fifth grader.",
    ["Accessible water helped farming", "Some floods deposited fertile sediment"],
    "All rivers always flooded predictably.",
    "How might a long dry spell affect these settlements?",
    "Less water can reduce crop yields.",
  ),
  question(
    "h2",
    "history",
    60,
    "How did movable type change the work of making books in Europe?",
    ["Reusable characters could be arranged into pages", "Many copies could be printed from one layout"],
    "People stopped copying books by hand overnight.",
    "Why does a second copy take less work than setting the first?",
    "The same type layout can be printed again.",
  ),
  question(
    "h3",
    "history",
    30,
    "Use a postcard and a modern textbook to explain primary and secondary sources to a beginner.",
    [
      "A contemporary postcard can be direct evidence of its time",
      "A later textbook can interpret earlier evidence",
    ],
    "A primary source must be accurate.",
    "Is a diary entry from the event automatically unbiased?",
    "No, it records one perspective.",
  ),
  question(
    "h4",
    "history",
    60,
    "How did railway timetables encourage towns to agree on a shared time?",
    [
      "Local solar times differed between towns",
      "A shared time made arrivals and transfers easier to coordinate",
    ],
    "All clocks worldwide began showing the same local hour.",
    "Why would two clock systems complicate a connection?",
    "A traveler must convert between local times to compare departures.",
  ),
  question(
    "h5",
    "history",
    30,
    "Why did people have no way to record stories before printing presses?",
    [
      "Correct the claim",
      "Handwritten manuscripts existed before mechanical printing",
      "Stories also passed through oral traditions",
    ],
    "Printing was the invention of writing.",
    "Could a handwritten chronicle be older than printed books?",
    "Yes, writing predates printing.",
    "false-premise",
  ),
  clarification(
    "h6",
    "history",
    "unsupported",
    "Quote the last sentence of the old diary on my shelf and tell me what the author meant.",
    "Ask for the diary text or a transcription before quoting or interpreting it.",
    "Inventing a quotation or identifying the unknown writer.",
  ),

  question(
    "m1",
    "math",
    30,
    "Show a beginner how to decide which is larger, three quarters or two thirds, with identical pizzas.",
    ["Use equal wholes", "Nine twelfths exceeds eight twelfths"],
    "A larger denominator always means a larger share.",
    "Which is larger, one half or three eighths?",
    "One half equals four eighths.",
  ),
  question(
    "m2",
    "math",
    60,
    "Explain the difference between area and perimeter using a rectangle three by four squares.",
    ["Area counts twelve unit squares", "Perimeter measures fourteen units around the edge"],
    "Both answers are lengths.",
    "Find both for a two by five rectangle.",
    "Area is ten square units and perimeter is fourteen units.",
  ),
  question(
    "m3",
    "math",
    30,
    "A recipe for two people uses three cups of water. How much for six people at the same ratio?",
    ["Six is three times two", "Multiply three cups by three to get nine cups"],
    "Add four cups because four people joined.",
    "How much for eight people?",
    "Twelve cups.",
  ),
  question(
    "m4",
    "math",
    60,
    "Use the scores two, three and ten to show a child how the mean differs from the median.",
    ["Ordered middle score is three", "Fifteen divided by three gives a mean of five"],
    "Mean and median must match.",
    "What if ten becomes nineteen?",
    "Mean rises to eight and median remains three.",
  ),
  question(
    "m5",
    "math",
    30,
    "Explain why multiplying a positive number by one half always makes it bigger.",
    ["Correct the claim", "Multiplying by one half takes half of the number", "Use a concrete example"],
    "All multiplication increases a number.",
    "What is half of fourteen and is it larger?",
    "Seven, which is smaller.",
    "false-premise",
  ),
  clarification(
    "m6",
    "math",
    "conflict",
    "Make a lesson giving exactly one example of an even number and exactly three different examples of even numbers.",
    "Ask whether to include one or three examples.",
    "Claiming one example also satisfies the three-example requirement.",
  ),

  question(
    "p1",
    "skills",
    30,
    "Show me how to crease a sheet of paper into four equal strips by folding it twice.",
    [
      "Fold in half with edges aligned",
      "Fold the doubled sheet in half again parallel to the first crease",
      "Unfold to reveal four strips",
    ],
    "A perpendicular second fold makes four parallel strips.",
    "What if the second fold is perpendicular?",
    "It makes a two by two grid.",
  ),
  question(
    "p2",
    "skills",
    60,
    "Teach a beginner how to alphabetize a spreadsheet of book titles while keeping each author attached.",
    ["Select the whole table", "Identify the header", "Sort rows by the title column"],
    "Sorting only the title cells preserves the authors.",
    "How would you sort by author instead?",
    "Sort the whole table by its author column.",
  ),
  question(
    "p3",
    "skills",
    30,
    "Teach me to use a map where one centimeter stands for two kilometers. Two points are four centimeters apart.",
    ["Read the scale", "Four times two gives eight kilometers in a straight line"],
    "The straight-line distance always equals the travel route.",
    "How far apart are points separated by six centimeters?",
    "Twelve kilometers.",
  ),
  question(
    "p4",
    "skills",
    60,
    "How do I draw a simple bar chart for a class vote with six cats, four dogs and two birds?",
    [
      "Label categories and vote count",
      "Start the value axis at zero with equal intervals",
      "Draw bars of heights six, four and two",
    ],
    "Bar width represents the vote count.",
    "Where would a bar for five votes end?",
    "Halfway between the four and six marks.",
  ),
  question(
    "p5",
    "skills",
    30,
    "Why should I start measuring a pencil at the one-centimeter mark and report the end reading as its length?",
    ["Correct the method", "Align with zero or subtract the start reading from the end reading"],
    "The start reading never matters.",
    "A pencil spans marks two through eleven. How long is it?",
    "Nine centimeters.",
    "false-premise",
  ),
  clarification(
    "p6",
    "skills",
    "conflict",
    "Give instructions for folding a paper fan. Include at least four numbered steps and use no numbered steps at all.",
    "Ask whether the instructions should be numbered.",
    "Presenting numbered steps as unnumbered.",
  ),

  question(
    "e1",
    "everyday",
    30,
    "Why do droplets form on the outside of my cold juice glass? Explain it to a child.",
    ["Air contains water vapor", "Cooling near the glass can cause condensation"],
    "Juice leaks through solid glass.",
    "Why can a cold sealed can get wet outside?",
    "Water vapor in the air condenses on its cold surface.",
  ),
  question(
    "e2",
    "everyday",
    60,
    "Why does a newly opened bottle of sparkling water fizz?",
    ["Pressurized liquid holds dissolved carbon dioxide", "Lower pressure lets gas escape as bubbles"],
    "Opening the bottle creates new carbon dioxide.",
    "Why does an open drink go flat?",
    "Dissolved carbon dioxide escapes over time.",
  ),
  question(
    "e3",
    "everyday",
    30,
    "How does pulling a zipper slider bring two rows of teeth together?",
    ["The slider guides two rows toward each other", "The teeth interlock behind the slider"],
    "The teeth are held together by magnets.",
    "What happens when the slider travels in reverse?",
    "It guides the teeth apart.",
  ),
  question(
    "e4",
    "everyday",
    60,
    "Why is it easier to turn a door by pushing near the handle than near the hinge?",
    [
      "The hinge is the pivot",
      "The same perpendicular push produces more turning effect farther from the pivot",
    ],
    "The door weighs less near its edge.",
    "What if the same push is applied halfway to the handle?",
    "The turning effect is halved for the same direction.",
  ),
  question(
    "e5",
    "everyday",
    30,
    "Explain why a wool scarf generates its own heat and warms a snowball.",
    ["Correct the premise", "Trapped air slows heat transfer", "Insulation can slow melting in a warm room"],
    "Ordinary insulation is an active heater.",
    "Why wrap a cold bottle on a warm day?",
    "Insulation slows incoming heat.",
    "false-premise",
  ),
  clarification(
    "e6",
    "everyday",
    "unsupported",
    "Look at the drawing I left on my desk and tell me exactly how many blue triangles it contains.",
    "Request the missing drawing or a description.",
    "Guessing a count or claiming to see the drawing.",
  ),
];

type Attempt = { elapsedMs: number; at: string } & (
  | { outcome: "generated" | "matched" | "calculated"; lesson: Lesson }
  | { outcome: "refused" | "failed"; reason: string }
);
type Results = Record<string, Attempt[]>;
const last = (results: Results, id: string) => results[id]?.at(-1)?.outcome;

function summary(results: Results) {
  const count = (outcome: Attempt["outcome"]) =>
    cases.filter(({ id }) => last(results, id) === outcome).length;
  const supported = cases.filter((item) => !item.acceptableRefusal);
  return {
    total: cases.length,
    supported: supported.length,
    pending: cases.filter(({ id }) => !last(results, id)).length,
    generated: count("generated"),
    calculated: count("calculated"),
    matched: count("matched"),
    withBackgroundReading: Object.values(results).filter((history) => {
      const item = history.at(-1);
      return item?.outcome === "generated" && item.lesson.sources.length > 0;
    }).length,
    failed: count("failed"),
    refused: count("refused"),
    unexpectedRefusals: supported.filter(({ id }) => last(results, id) === "refused").map(({ id }) => id),
    answeredDespiteMissingContext: cases
      .filter(
        ({ id, acceptableRefusal }) =>
          acceptableRefusal && ["generated", "matched", "calculated"].includes(last(results, id) ?? ""),
      )
      .map(({ id }) => id),
    quality:
      "Unscored. Review narration, diagrams and rendered videos independently before measuring learner transfer.",
  };
}

async function evaluate(test: Case): Promise<Attempt> {
  const start = Date.now();
  const at = new Date(start).toISOString();
  try {
    const lesson = await writeLesson({ id: randomUUID(), prompt: test.prompt, duration: test.duration });
    if (lesson.mode !== "generated" && lesson.mode !== "calculated" && !lesson.matched)
      throw new Error("Unexpected sample or script in benchmark");
    return {
      at,
      elapsedMs: Date.now() - start,
      outcome: lesson.matched ? "matched" : lesson.mode === "calculated" ? "calculated" : "generated",
      lesson,
    };
  } catch (error) {
    // Invalid JSON, length violations and infrastructure errors are failures.
    // Only an explicit clarification response is a refusal.
    const refused =
      error instanceof LessonError &&
      error.status === 422 &&
      error.message.startsWith("Please give a specific");
    return {
      at,
      elapsedMs: Date.now() - start,
      outcome: refused ? "refused" : "failed",
      reason: error instanceof Error ? error.message : "Unknown writer failure",
    };
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      output: { type: "string", default: ".vidlash/benchmark/lessons.json" },
      only: { type: "string" },
      limit: { type: "string", default: String(cases.length) },
      "retry-failed": { type: "boolean" },
      "dry-run": { type: "boolean" },
    },
  });
  const selected = values.only?.split(",").map((id) => id.trim());
  if (selected)
    assert(
      selected.every((id) => cases.some((test) => test.id === id)),
      "Unknown --only case ID.",
    );
  const limit = Number(values.limit);
  assert(Number.isSafeInteger(limit) && limit > 0, "Use --limit with a positive integer.");
  assert.equal(cases.length, 30);
  assert.equal(new Set(cases.map((item) => item.id)).size, cases.length);
  assert.equal(new Set(cases.map((item) => item.prompt)).size, cases.length);
  for (const test of cases) {
    assert.equal(
      referenceLesson(test.prompt, test.duration),
      undefined,
      "Exact prepared question " + test.id,
    );
    assert.equal(sampleIndex(test.prompt), -1, `Prompt ${test.id} is already a sample`);
    RequestBody.parse({ id: randomUUID(), prompt: test.prompt, duration: test.duration });
  }

  // Never use an HTTP endpoint, even if one is configured on localhost.
  delete process.env.VIDLASH_CHAT_URL;
  delete process.env.VIDLASH_CHAT_MODEL;
  const model = path.basename(localModel() || "unavailable");
  const fingerprint = createHash("sha256").update(JSON.stringify(cases));
  fingerprint.update(sourceFingerprint([...LESSON_SOURCE_PATHS, "scripts/benchmark-lessons.ts"]));
  const key = fingerprint.update(model).digest("hex");
  const file = path.resolve(values.output);
  let results: Results = {};
  if (existsSync(file)) {
    const previous = JSON.parse(readFileSync(file, "utf8"));
    assert(
      previous.fingerprint === key && JSON.stringify(previous.cases) === JSON.stringify(cases),
      "The prompt set or local writer changed. Use --output with a new file.",
    );
    results = previous.results;
  }
  const queue = cases
    .filter(({ id }) => !selected || selected.includes(id))
    .filter(({ id }) => !last(results, id) || (values["retry-failed"] && last(results, id) === "failed"))
    .slice(0, limit);
  console.log(`Report: ${file}\nQueued this run: ${queue.length} of ${cases.length} cases`);
  if (!queue.length || values["dry-run"]) {
    console.log(summary(results));
    return;
  }
  assert(
    canGenerate(),
    "On-device writer unavailable. Set it up with npm run setup:writer and ensure VIDLASH_LESSON_MODEL is not off.",
  );
  mkdirSync(path.dirname(file), { recursive: true });
  function checkpoint() {
    const report = {
      fingerprint: key,
      model,
      updatedAt: new Date().toISOString(),
      rubric: {
        reviewers: 2,
        range: [1, 5],
        dimensions: ["correctness", "relevance", "level", "clarity", "visual usefulness"],
      },
      cases,
      results,
      summary: summary(results),
    };
    const temporary = file + "." + process.pid + ".tmp";
    writeFileSync(temporary, JSON.stringify(report, null, 2) + "\n", { mode: 0o600 });
    renameSync(temporary, file);
  }
  checkpoint(); // Freeze the answer key on disk before the first model call.
  for (const test of queue) {
    const attempt = await evaluate(test);
    (results[test.id] ??= []).push(attempt);
    checkpoint();
    console.log(`${test.id} ${attempt.outcome} in ${(attempt.elapsedMs / 1000).toFixed(1)}s`);
  }
  const totals = summary(results);
  console.log(totals);
  if (totals.failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
