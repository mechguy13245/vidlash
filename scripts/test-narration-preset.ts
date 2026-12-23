import assert from "node:assert/strict";
import { test } from "node:test";
import { referenceLesson } from "../lib/lessons/references";
import { sampleLesson } from "../lib/lessons/samples";
import type { Lesson } from "../lib/lessons/types";
import { chooseNarrator, narrationLanguage } from "../lib/media/narration-preset";

const voices = {
  VIDLASH_ELEVENLABS_VOICE_US_TUTOR: "fixture-us-tutor",
  VIDLASH_ELEVENLABS_VOICE_US_DOCUMENTARY: "fixture-us-documentary",
  VIDLASH_ELEVENLABS_VOICE_US_STORY: "fixture-us-story",
  VIDLASH_ELEVENLABS_VOICE_US_EXPLAINER: "fixture-us-explainer",
  VIDLASH_ELEVENLABS_VOICE_ES: "fixture-es",
  VIDLASH_SARVAM_VOICE_US_DOCUMENTARY: "fixture_en_documentary",
  VIDLASH_SARVAM_VOICE_US_EXPLAINER: "fixture_en_explainer",
};
const approvedEnv = { ...voices, VIDLASH_SARVAM_APPROVED_US_ENGLISH: "1" };

function styleLesson(title: string, narration: string, mode: Lesson["mode"] = "generated"): Lesson {
  return { title, mode, sources: [], scenes: [{ heading: "Start", narration, visual: "" }] };
}

function prepared(question: string, duration: 30 | 60 = 30) {
  const lesson = referenceLesson(question, duration);
  assert(lesson, "Missing prepared lesson fixture");
  return lesson;
}

test("chooses one configured American voice for each lesson tone", () => {
  const cases = [
    [styleLesson("One number is larger", "Three is larger than two.", "calculated"), "tutor"],
    [prepared("How did movable type work?"), "documentary"],
    [styleLesson("Why can friendships end?", "A friendship can change as people's lives change."), "story"],
    [sampleLesson(0, 30), "explainer"],
    [prepared("How can I sort spreadsheet rows without mixing up the columns?"), "explainer"],
  ] as const;
  for (const [lesson, preset] of cases) {
    assert.deepEqual(chooseNarrator(lesson, { env: voices }), {
      provider: "elevenlabs", voiceId: "fixture-us-" + preset, preset, language: "en",
    });
  }
});

test("eligible documentary and explainer voices use Sarvam with explicit approval and availability", () => {
  const documentary = prepared("How did movable type work?");
  assert.deepEqual(chooseNarrator(documentary, { env: approvedEnv }), {
    provider: "sarvam", voiceId: "fixture_en_documentary", preset: "documentary", language: "en", pace: 0.94,
  });
  assert.deepEqual(chooseNarrator(sampleLesson(0, 30), { env: approvedEnv }), {
    provider: "sarvam", voiceId: "fixture_en_explainer", preset: "explainer", language: "en", pace: 1,
  });
  const conditions = [
    { env: { ...approvedEnv, VIDLASH_SARVAM_APPROVED_US_ENGLISH: "true" } },
    { env: { ...approvedEnv, VIDLASH_SARVAM_VOICE_US_DOCUMENTARY: "" } },
    { env: { ...approvedEnv, VIDLASH_SARVAM_VOICE_US_DOCUMENTARY: "bad/id" } },
    { env: approvedEnv, sarvamAvailable: false },
  ];
  for (const condition of conditions) {
    assert.equal(chooseNarrator(documentary, condition)?.voiceId, "fixture-us-documentary");
  }
  assert.equal(chooseNarrator(styleLesson("Long division", "Divide ten by two."), { env: approvedEnv })?.provider, "elevenlabs");
  assert.equal(chooseNarrator(styleLesson("Friendship and grief", "Loss can feel different for every person."), { env: approvedEnv })?.provider, "elevenlabs");
});

test("defaults to a neutral tested American voice or leaves narration to the caller", () => {
  const lesson = prepared("How did movable type work?");
  assert.equal(chooseNarrator(lesson, { env: {} }), undefined);
  assert.equal(chooseNarrator(lesson, { env: { ELEVENLABS_VOICE_DEFAULT: "legacy-default" } }), undefined);
  assert.equal(chooseNarrator(lesson, { env: { VIDLASH_ELEVENLABS_VOICE_US_DOCUMENTARY: "not a safe/id" } }), undefined);
  assert.equal(chooseNarrator(lesson, { env: voices, elevenLabsAvailable: false }), undefined);
  assert.equal(chooseNarrator(lesson, { env: { VIDLASH_ELEVENLABS_VOICE_US_EXPLAINER: " fixture-us-explainer " } })?.voiceId,
    "fixture-us-explainer");
});

test("uses the separately configured Spanish voice and keeps Spanish off Sarvam and American voices", () => {
  const boat = prepared("¿Por qué flotan los barcos?", 60);
  assert.equal(narrationLanguage(boat), "es");
  const script = styleLesson("My notes", "El aire se enfría con el vidrio. El agua pasa de gas a líquido.", "notes");
  assert.equal(narrationLanguage(script), "es");
  const short = styleLesson("My short notes", "El Sol calienta la Tierra.", "notes");
  for (const lesson of [boat, script, short]) {
    assert.deepEqual(chooseNarrator(lesson, { env: approvedEnv }), {
      provider: "elevenlabs", voiceId: "fixture-es", preset: "explainer", language: "es",
    });
    assert.equal(chooseNarrator(lesson, { env: { ...approvedEnv, VIDLASH_ELEVENLABS_VOICE_ES: "" } }), undefined);
    assert.equal(chooseNarrator(lesson, { env: approvedEnv, elevenLabsAvailable: false }), undefined);
  }
  const ambiguous = styleLesson("Untitled", "Un paso más.");
  assert.equal(chooseNarrator(ambiguous, { env: approvedEnv, language: "es" })?.voiceId, "fixture-es");
  assert.equal(chooseNarrator(boat, { env: approvedEnv, language: "en" })?.language, "en");
});

test("English lessons retain the explainer tone with an incidental story, historic example or Spanish phrase", () => {
  const cases = [
    styleLesson("The relationship between light and color", "Imagine telling a story about an old rainbow."),
    styleLesson("History in a browser", "One saved web page can appear again in your search."),
    styleLesson("Places to study rainfall", "The hikers went from El Paso and La Jolla to Los Angeles."),
    styleLesson("How do you say hello in Spanish?", "In Spanish, the word for hello is hola."),
    styleLesson("An old Spanish proverb", "The phrase “El que la hace la paga.”"),
    styleLesson("¡Wow! Why do rainbows appear?", "Light passes through drops of water."),
  ];
  for (const lesson of cases) {
    assert.equal(narrationLanguage(lesson), "en");
    assert.equal(chooseNarrator(lesson, { env: voices })?.voiceId, "fixture-us-explainer");
  }
});
