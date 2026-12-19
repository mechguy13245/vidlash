/** Read only the 300 synthetic draft files. Never invoke the writer or render media. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { artSteps } from "../../lib/lessons/art";
import { editorialIssue, storyboardFeedback } from "../../lib/lessons/editor";
import { compareFractions } from "../../lib/lessons/fractions";
import { lessonIssues } from "../../lib/lessons/messages";
import type { Lesson } from "../../lib/lessons/types";
import { qualityCases, type QualityCase } from "./cases";

const cases = qualityCases();
const comparisons = cases.filter((row) => row.expected === "comparison");
const controls = cases.filter((row) => row.expected === "clarification");
assert.equal(comparisons.length, 36);
assert.equal(controls.length, 30);

const required = z.string().trim().min(1);
const lessonSchema = z.object({
  mode: z.enum(["generated", "reference", "sample", "calculated", "notes"]),
  title: required,
  sources: z.array(z.string()),
  scenes: z.array(z.object({ heading: required, narration: required, visual: z.string().trim() })).min(1),
});
const draft = z.object({
  id: z.string(),
  prompt: z.string(),
  duration: z.number(),
  ms: z.number().nonnegative(),
  lesson: lessonSchema.optional(),
  error: z.string().min(1).optional(),
}).refine((value) => !!value.lesson !== !!value.error);

function validate(row: QualityCase, data: unknown) {
  const parsed = draft.safeParse(data);
  if (!parsed.success) return "invalid";
  const { id, prompt, duration } = parsed.data;
  if (id !== row.id || prompt !== row.prompt || duration !== row.duration) return "mismatch";
  return parsed.data;
}

function load(dir: string, row: QualityCase) {
  let raw: string;
  try {
    raw = readFileSync(join(dir, row.id + ".json"), "utf8");
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "ENOENT" ? "missing" : "unreadable";
  }
  try {
    return validate(row, JSON.parse(raw));
  } catch {
    return "invalid";
  }
}

const reasons = ["topic", "material", "conflict", "clarify"] as const;
function clarification(error: string | undefined) {
  return reasons.find((key) => error === lessonIssues[key] || error === key);
}

// Separate from the production parser and denominator algorithm. This vocabulary
// covers just the fixed benchmark, including the five worded comparisons.
const cardinals = (
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen " +
  "fifteen sixteen seventeen eighteen nineteen twenty"
).split(" ");
const units = (
  "_ _ half third quarter fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth " +
  "fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth"
).split(" ");
function answerKey(row: QualityCase) {
  const terms = row.prompt.toLowerCase().match(/\d+|[a-z]+/g)!.map((token) =>
    Number(token) || Math.max(cardinals.indexOf(token), units.indexOf(token.replace(/s$/, ""))),
  ).filter((n) => n > 0);
  assert.equal(terms.length, 4, row.id);
  const [a, b, c, d] = terms;
  const sign = a * d === b * c ? "=" : a * d > b * c ? ">" : "<";
  const smaller = row.prompt.includes("smaller");
  const say = (n: number, den: number) => cardinals[n] + " " + units[den] + (n === 1 ? "" : "s");
  const left = say(a, b), right = say(c, d);
  const leftFirst = smaller ? sign === "<" : sign === ">";
  const [first, second] = leftFirst ? [left, right] : [right, left];
  const spoken = sign === "=" ? left + " equals " + right
    : first + (smaller ? " is smaller than " : " is larger than ") + second;
  let common = b;
  while (common % d) common += b;
  const top = (a * common) / b, bottom = (c * common) / d;
  const conversion = (n: number, den: number, count: number) =>
    n + "/" + den + (den === common ? " already fits" : " = " + count + "/" + common);
  return {
    heading: a + "/" + b + " " + sign + " " + c + "/" + d,
    spoken,
    top: conversion(a, b, top),
    bottom: conversion(c, d, bottom),
    gap: sign === "=" ? "An equal share" : "The difference is " + Math.abs(top - bottom) + "/" + common,
    visuals: ["whole", "parts", "top", "bottom", "compare", "difference"]
      .map((phase) => ["fraction", ...terms, phase].join("|")),
  };
}

function comparisonIssue(key: ReturnType<typeof answerKey>, lesson: Lesson) {
  if (lesson.mode !== "calculated") return "comparisonNotCalculated";
  const s = lesson.scenes;
  if (s[4]?.heading !== key.heading ||
    s[4].narration.toLowerCase().split(/[.?!]\s*/).filter(Boolean).at(-1) !== key.spoken)
    return "comparisonAnswer";
  if (s[2].heading !== key.top || s[3].heading !== key.bottom || s[5]?.heading !== key.gap ||
    s.length !== key.visuals.length || key.visuals.some((visual, i) => s[i].visual !== visual))
    return "comparisonWork";
}

function wordStats(counts: number[]) {
  if (!counts.length) return { drafts: 0 };
  const total = counts.reduce((sum, n) => sum + n, 0);
  return {
    drafts: counts.length, total, min: Math.min(...counts),
    mean: Math.round(total / counts.length * 10) / 10, max: Math.max(...counts),
  };
}

function evaluate(dir: string) {
  const issues: Record<string, string[]> = {};
  const flag = (key: string, id: string) => (issues[key] ??= []).push(id);
  const modes = { generated: 0, reference: 0, sample: 0, calculated: 0, notes: 0 };
  const words = { 30: [] as number[], 60: [] as number[] };
  const clarificationControls = {
    expected: controls.length, accepted: 0, answered: 0, otherError: 0,
    reasons: { topic: 0, material: 0, conflict: 0, clarify: 0 },
  };
  const eligible = { expected: cases.length - controls.length, drafts: 0, declined: 0, otherError: 0, modes };
  const fractions = { expected: comparisons.length, drafts: 0, calculated: 0, verified: 0 };
  const storyboards = { scenes: 0, planned: 0, layered: 0, artFailures: 0, fullyPlanned: 0 };
  const cues = { openingQuestion: 0, openingChoice: 0, anyChoice: 0, closingQuestion: 0, closingChangeCue: 0 };
  let valid = 0;
  for (const row of cases) {
    const { id, prompt, duration, expected } = row;
    const record = load(dir, row);
    if (typeof record === "string") {
      flag(record, id);
      continue;
    }
    valid++;
    const { lesson, error } = record;
    const reason = clarification(error);
    if (expected === "clarification") {
      if (reason) {
        clarificationControls.accepted++;
        clarificationControls.reasons[reason]++;
      } else if (lesson) {
        clarificationControls.answered++;
        flag("controlAnswered", id);
      } else {
        clarificationControls.otherError++;
        flag("controlError", id);
      }
      continue;
    }
    if (!lesson) {
      if (reason) eligible.declined++;
      else eligible.otherError++;
      flag(reason ? "unexpectedClarification" : "draftError", id);
      continue;
    }
    eligible.drafts++;
    modes[lesson.mode]++;
    if (expected === "comparison") {
      fractions.drafts++;
      if (lesson.mode === "calculated") fractions.calculated++;
      const problem = comparisonIssue(answerKey(row), lesson);
      if (problem) flag(problem, id);
      else fractions.verified++;
    } else if (lesson.mode === "calculated") flag("unexpectedCalculation", id);

    const { scenes } = lesson;
    const narration = scenes.map((s) => s.narration).join(" ");
    const count = narration.split(/\s+/).length;
    words[duration].push(count);
    const [low, high] = duration === 30 ? [54, 90] : [107, 175];
    if (count < low) flag("belowWordTarget", id);
    if (count > high) flag("aboveWordTarget", id);
    const text = [lesson.title, ...scenes.flatMap((s) => [s.heading, s.narration, ...s.visual.split("|")])];
    if (text.some(editorialIssue)) flag("editorialHazard", id);
    if (scenes.length < 2) flag("singleScene", id);
    if (storyboardFeedback(prompt, lesson)) flag("storyboardFeedback", id);
    if (scenes.some((s) => /^Part \d+ of \d+$/i.test(s.heading))) flag("placeholderHeading", id);
    if (scenes.some((s) => s.heading.toLowerCase() === prompt.toLowerCase())) flag("echoedPrompt", id);
    if (/^(?:welcome|in this video|let.s dive|today we.ll|here.s a fun fact)\b/i.test(narration))
      flag("genericOpening", id);

    const opening = scenes[0], closing = scenes.at(-1)!;
    if (opening.narration.includes("?")) cues.openingQuestion++;
    if (opening.visual.startsWith("choice|")) cues.openingChoice++;
    if (scenes.some((s) => s.visual.startsWith("choice|"))) cues.anyChoice++;
    if (closing.narration.includes("?")) cues.closingQuestion++;
    if (/\b(if|when|instead|now|next time|try|change|swap|replace|suppose|imagine)\b/i.test(closing.narration))
      cues.closingChangeCue++;
    if (scenes.some((s, i) => s.visual.startsWith("choice|") &&
      (!s.narration.includes("?") || i === scenes.length - 1))) flag("checkChoice", id);

    storyboards.scenes += scenes.length;
    const planned = scenes.filter((s) => s.visual).length;
    storyboards.planned += planned;
    if (planned === scenes.length) storyboards.fullyPlanned++;
    else flag("blankVisual", id);
    let failures = 0;
    for (let i = 0; i < scenes.length; i++) {
      try {
        const steps = artSteps(lesson, i);
        if (!Number.isInteger(steps) || steps < 1) failures++;
        else if (steps > 1) storyboards.layered++;
      } catch {
        failures++;
      }
    }
    storyboards.artFailures += failures;
    if (failures) flag("artFailure", id);
  }
  return {
    records: { expected: cases.length, valid, missing: issues.missing?.length ?? 0 },
    eligible, clarificationControls, fractions, storyboards,
    words: { 30: wordStats(words[30]), 60: wordStats(words[60]) }, cues,
    issues: Object.fromEntries(Object.entries(issues).map(([key, ids]) => [key, { count: ids.length, ids }])),
    requiresHumanReview: ["accuracy", "relevance", "teaching", "visual fit", "recorded pacing", "learner outcomes"],
  };
}

function selfTest() {
  for (const row of cases) {
    for (const duration of [30, 60] as const) {
      const lesson = compareFractions(row.prompt, duration);
      if (row.expected !== "comparison") {
        assert.equal(lesson, undefined, row.id);
        continue;
      }
      assert(lesson, row.id);
      assert.equal(comparisonIssue(answerKey(row), lesson), undefined, row.id);
      for (const i of lesson.scenes.keys()) assert(artSteps(lesson, i) > 0, row.id);
    }
  }
  const guards = [
    "Compare 1/0 with 3/4.", "Compare 3/2 and 1/2.", "Compare 1/3, 1/4 and 1/5.",
    "Compare 1/2 and 3/4 then add them.", "Which is larger, 3/4 of 12 or 2/3 of 24?",
  ];
  for (const prompt of guards) assert.equal(compareFractions(prompt, 30), undefined);

  const row = comparisons[0];
  const lesson = compareFractions(row.prompt, row.duration)!;
  const key = answerKey(row);
  const input = { ...row, lesson, ms: 0 };
  assert.equal(typeof validate(row, input), "object");
  for (const change of [{ id: "wrong" }, { prompt: row.prompt + " " }, { duration: 60 }])
    assert.equal(validate(row, { ...input, ...change }), "mismatch");
  assert.equal(validate(row, { ...input, error: "clarify" }), "invalid");
  assert.equal(validate(row, { ...input, lesson: { ...lesson, scenes: [] } }), "invalid");
  for (const reason of reasons) assert.equal(clarification(lessonIssues[reason]), reason);
  assert.equal(clarification(lessonIssues.writing), undefined);
  assert.equal(comparisonIssue(key, { ...lesson, mode: "generated" }), "comparisonNotCalculated");
  lesson.scenes[2].visual = "";
  assert.equal(comparisonIssue(key, lesson), "comparisonWork");
  lesson.scenes[4].narration = "Something else.";
  assert.equal(comparisonIssue(key, lesson), "comparisonAnswer");
  lesson.scenes[4].narration = key.spoken;
  lesson.scenes[4].heading = "5/9 > 7/12";
  assert.equal(comparisonIssue(key, lesson), "comparisonAnswer");
  return {
    verifiedPerDuration: comparisons.length, durations: [30, 60],
    otherPromptsSkippedPerDuration: cases.length - comparisons.length, extraGuards: guards.length,
  };
}

const [input, extra] = process.argv.slice(2);
if (!input || extra !== undefined || (input.startsWith("-") && input !== "--self-test")) {
  console.error("Usage: node --import tsx scripts/quality/evaluate.ts <draft-directory> | --self-test");
  process.exitCode = 2;
} else if (input === "--self-test") {
  console.log(JSON.stringify(selfTest()));
} else {
  const report = evaluate(input);
  console.log(JSON.stringify(report));
  if (report.records.valid !== report.records.expected) process.exitCode = 1;
}
