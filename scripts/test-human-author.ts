import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mock } from "node:test";
import { writeLesson, parseLesson, prepareLesson, LessonError } from "../lib/lessons/author";
import { writeHumanLesson, HumanAuthorError } from "../lib/lessons/human-author";
import { humanTopicContract } from "../lib/lessons/human-topics";
import { withWriterDiagnostics, type WriterDiagnostic } from "../lib/lessons/writer-diagnostics";
import { lessonIssues } from "../lib/lessons/messages";
import type { LessonScene } from "../lib/lessons/types";

const prompt = "What is detachment?";
const contract = humanTopicContract(prompt)!;
assert(contract && contract.sources.length);
const sourceId = contract.sources[0].id;
const draft = {
  title: "Caring with boundaries",
  scenes: [
    { heading: "One everyday meaning", narration: "In everyday relationships, detachment can mean caring without trying to control every outcome.", visual: "core|Care|Connection|Boundaries" },
    { heading: "An example", narration: "For example, a friend may choose a different job even after hearing your concerns.", visual: "compare|Your concern|Offer a view|Friend's choice|Their decision" },
    { heading: "Keep the connection", narration: "You can listen and offer help while respecting their decision. That differs from withdrawing all care or ignoring responsibilities.", visual: "compare|Boundaries|Keep caring|Withdrawal|Lose connection" },
    { heading: "Different meanings", narration: "The word has other meanings, so the context matters. Boundaries need not erase feelings.", visual: "core|Context matters|Meaning varies|Feelings remain" },
  ],
};
const pass = JSON.stringify({ accepted: true, feedback: "", sourceIds: [sourceId] });
const fail = JSON.stringify({ accepted: false, feedback: "Do not prescribe emotional withdrawal as a universal solution.", sourceIds: [] });
const raw = JSON.stringify(draft);
const parseScene = (value: unknown) => value as LessonScene;

async function exercise(replies: Array<string | Error>, extra: Partial<Parameters<typeof writeHumanLesson>[0]> = {}) {
  const calls: Array<{ classify: boolean; content: string }> = [];
  const events: WriterDiagnostic[] = [];
  const stages: number[] = [];
  const run = withWriterDiagnostics(events, () => writeHumanLesson({
    prompt, duration: 30, contract, parseLesson, parseScene,
    stage: async (_, progress) => { stages.push(progress); },
    complete: async (messages, classify = false) => {
      calls.push({ classify, content: messages.map(message => message.content).join("\n") });
      const next = replies.shift();
      assert.notEqual(next, undefined, "unexpected completion beyond bounded attempts");
      if (next instanceof Error) throw next;
      return next!;
    }, ...extra,
  }));
  return { run, calls, events, stages };
}

async function main() {
  const good = await exercise([raw, pass]);
  const lesson = await good.run;
  assert.equal(lesson.title, draft.title);
  assert.deepEqual(lesson.sources, [contract.sources[0].url]);
  assert.deepEqual(good.calls.map(call => call.classify), [false, true]);
  assert(good.calls.every(call => call.content.includes(sourceId)));
  assert(!good.calls[1].content.includes('"sources":[]'), "the reviewer selects citations rather than rejecting a deliberately uncited draft");
  assert(!good.calls[0].content.includes("Explain the actual mechanism"));

  const repaired = await exercise([raw, fail, raw, pass]);
  await repaired.run;
  assert.equal(repaired.calls.length, 4);
  assert(repaired.calls[2].content.includes("Do not prescribe"));
  // The second review sees its own earlier objection; the first review does not.
  assert(repaired.calls[3].classify && repaired.calls[3].content.includes('"previousFeedback":"Do not prescribe'));
  assert(!repaired.calls[1].content.includes('"previousFeedback":'));
  assert(repaired.stages.every((progress, index) => index === 0 || progress >= repaired.stages[index - 1]));
  assert(repaired.events.some(event => event.outcome === "editorial_rejected"));

  for (const badReview of [fail, "not JSON", JSON.stringify({ accepted: true, feedback: "", sourceIds: ["invented-source"] })]) {
    const rejected = await exercise([raw, badReview, raw, badReview]);
    await assert.rejects(rejected.run, error => error instanceof HumanAuthorError && error.reason === "rejected");
    assert.equal(rejected.calls.length, 4, "a rejected draft cannot use the old narration fallback");
  }
  const malformed = await exercise(["not JSON", "not JSON"]);
  await assert.rejects(malformed.run, HumanAuthorError);
  assert.equal(malformed.calls.length, 2);
  const abstractOnly = JSON.stringify({ ...draft, scenes: draft.scenes.map((scene, index) => index === 1
    ? { ...scene, heading: "Possible differences", narration: "Different people have different goals and may make decisions others do not prefer." } : scene) });
  const missingExample = await exercise([abstractOnly, abstractOnly]);
  await assert.rejects(missingExample.run, HumanAuthorError);
  assert(missingExample.calls.every(call => !call.classify));
  assert(missingExample.calls[1].content.includes("hypothetical everyday example"));
  const invalidDrawing = JSON.stringify({ ...draft, scenes: draft.scenes.map((scene, index) => index === 2
    ? { ...scene, visual: "core|Support|Care" } : scene) });
  const drawingRepair = await exercise([invalidDrawing, raw, pass]);
  await drawingRepair.run;
  assert(drawingRepair.calls[1].content.includes("Scene 3 has an invalid diagram"));
  assert(drawingRepair.events.some(event => event.stage === "parsing" && event.outcome === "invalid_schema"));
  const clarification = await exercise(['{"clarify":true}']);
  await assert.rejects(clarification.run, error => error instanceof HumanAuthorError && error.reason === "clarification");
  const providerError = new Error("test-only provider failure");
  const interrupted = await exercise([raw, providerError]);
  await assert.rejects(interrupted.run, error => error === providerError);

  const parent = { ...lesson, scenes: structuredClone(lesson.scenes) };
  const changed = { ...parent.scenes[1], narration: "For example, your friend can consider your advice and still choose another job." };
  const revision = await exercise([JSON.stringify(changed), pass], { parent, target: 1, prompt: "Make the second scene simpler." });
  const updated = await revision.run;
  assert.deepEqual(updated.scenes[0], parent.scenes[0]);
  assert.deepEqual(updated.scenes[2], parent.scenes[2]);
  assert.equal(updated.scenes[1].narration, changed.narration);
  assert.deepEqual(updated.sources, lesson.sources);
  assert.deepEqual(parent.scenes, lesson.scenes, "revision does not mutate the original");

  const loveContract = humanTopicContract("Why can love hurt?")!;
  const badScene = { ...changed, narration: "Heartbreak is chemically identical to the pain of a broken bone." };
  const hiddenTopic = await exercise([JSON.stringify(badScene), JSON.stringify(badScene)], {
    prompt: "Make scene two explain the hurt.", contract: loveContract,
    parent: { ...parent, title: "Valued connections" }, target: 1,
  });
  await assert.rejects(hiddenTopic.run, HumanAuthorError);
  assert(hiddenTopic.calls.every(call => !call.classify), "a generic edit title must not bypass the selected topic's guard");

  Object.assign(process.env, {
    VIDLASH_OFFLINE: "1", VIDLASH_AI_LIVE: "0", VIDLASH_AI_MOCK: "1",
    VIDLASH_LESSON_MODEL: "local", VIDLASH_CHAT_URL: "http://127.0.0.1:1/",
    VIDLASH_CHAT_MODEL: "fixture",
  });
  const responses = [raw, pass];
  const network = mock.method(globalThis, "fetch", async () => Response.json({ choices: [{ message: { content: responses.shift() } }] }));
  try {
    const routed = await writeLesson({ id: randomUUID(), prompt, duration: 30 });
    assert.deepEqual(routed.sources, lesson.sources);
    assert.equal(network.mock.callCount(), 2);
    const provided = "A person can care while recognizing limits on their control.";
    const notes = await writeLesson({ id: randomUUID(), prompt, notes: provided, duration: 30 });
    assert.equal(notes.scenes.map(scene => scene.narration).join(" "), provided);
    assert.equal(network.mock.callCount(), 2, "explicit pasted narration is not silently rewritten");
    const sample = await writeLesson({ id: randomUUID(), prompt: "How do rainbows form?", duration: 30 });
    assert.equal(sample.mode, "sample");
    assert.equal(network.mock.callCount(), 2, "existing science examples bypass human authoring");
    await assert.rejects(writeLesson({ id: randomUUID(), prompt: "Interpret my uploaded spreadsheet.", duration: 30 }), error => error instanceof LessonError && error.message === lessonIssues.material);
    await assert.rejects(writeLesson({ id: randomUUID(), prompt: "Use my uploaded spreadsheet to add a retirement example.", duration: 30 }, parent), error => error instanceof LessonError && error.message === lessonIssues.material);
    assert.equal(network.mock.callCount(), 2);
    // Messages and statements someone sent or posted cannot be seen unless pasted.
    for (const unseen of [
      "My ex sent me a long message last night. What does she really feel?",
      "The board posted a statement about the layoffs. Is it sincere or just PR?",
      "Read my sister's text and tell me what she means.",
      // Claimed but missing text, a card, and apostrophes that open no quotation.
      "My brother wrote to say he needs some space. I pasted it below. Is he angry with me?",
      "My neighbor's son left a thank-you card, and I'm not sure he's sincere. Can you read what he wrote?",
    ]) assert.throws(() => prepareLesson({ id: randomUUID(), prompt: unseen, duration: 30 }), (error: unknown) => error instanceof LessonError && error.message === lessonIssues.material, unseen);
    for (const answerable of [
      "Why do people write letters to their future selves?",
      "What does Stoicism really mean?",
      "Explain this message: 'Grief has no deadline.'",
      "My son wrote 'I'm fine' in his card. What does he really mean?",
      "I put my savings here in a bank. Is that wise?",
      "What should I see below the surface of a pond?",
    ]) assert.equal(prepareLesson({ id: randomUUID(), prompt: answerable, duration: 30 }), undefined, answerable);
    // A writer clarification about mentioned material asks for that material.
    responses.push(JSON.stringify({ clarify: true }));
    await assert.rejects(writeLesson({ id: randomUUID(), prompt: "Why does it hurt to reread my late husband's letters?", duration: 30 }), error => error instanceof LessonError && error.message === lessonIssues.material);
    assert.equal(network.mock.callCount(), 3);
    // A conceptual rejection says it failed review; it is not a numbers check.
    responses.push(raw, fail, raw, fail);
    await assert.rejects(writeLesson({ id: randomUUID(), prompt, duration: 30 }), error => error instanceof LessonError && error.message === lessonIssues.review);
    assert.equal(network.mock.callCount(), 7, "a rejected human draft makes no extra fallback call");
    assert(!/numbers/i.test(lessonIssues.review));
  } finally { network.mock.restore(); }
  console.log("PASS human author routing, reviewed source selection, bounded repairs, no unsafe fallback, malformed/rejected reviews, clarification, provider failure, isolated scene edits, pasted narration and factual lessons.");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
