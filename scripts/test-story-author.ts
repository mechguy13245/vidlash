import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { mock } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { PgDialect } from "drizzle-orm/pg-core";
import { parseLesson, prepareLesson, RequestBody, writeLesson, type LessonRequest } from "../lib/lessons/author";
import { lessonArtifactPrefix, REQUIRED_LESSON_ARTIFACTS } from "../lib/lessons/connected-types";
import { humanTopicContract } from "../lib/lessons/human-topics";
import { PostgresLessonStore, type LessonExecutor } from "../lib/lessons/jobs-postgres";
import { parseLessonRenderRequest } from "../lib/lessons/sandbox-protocol";
import { EXAMPLES, validateStoryPlan, type Lesson, type StoryBeat, type StoryPlan } from "../lib/lessons/types";

const request = (overrides: Partial<LessonRequest> = {}): LessonRequest => ({
  id: randomUUID(), duration: 30, prompt: "How does a thermos keep tea warm?", template: "story", ...overrides,
});

const draft = {
  title: "Tea in a thermos",
  scenes: [
    { heading: "Tea for later", narration: "Pour hot tea into a thermos and a mug. Which will stay warm longer?", visual: "compare|Thermos|Hot tea|Mug|Hot tea" },
    { heading: "An open mug", narration: "Heat from the tea moves out through the mug and into the air.", visual: "flow|Hot tea|Mug|Room air" },
    { heading: "Inside the flask", narration: "Look inside the thermos wall. There is almost no air between its two layers.", visual: "core|Thermos wall|Inner layer|Outer layer|Vacuum gap" },
    { heading: "Slow heat loss", narration: "That gap slows the transfer of heat out of the thermos.", visual: "flow|Vacuum gap|Slower heat loss" },
    { heading: "Pour again", narration: "Later, the tea from the thermos is still warmer than the tea in the mug.", visual: "compare|Thermos|Tea stays warmer|Mug|Tea cools faster" },
  ],
};

function plan(
  subjectId: string, openingQuestion: string, finalAnswer: string, states: string[], phrases: string[],
): StoryPlan {
  const actions: StoryBeat["action"][] = ["approach", "observe", "reveal", "compare", "return"];
  return {
    version: 1, subjectId, openingQuestion, finalAnswer,
    beats: phrases.map((spokenPhrase, scene) => ({
      scene, subjectId, initialState: states[scene], result: states[scene + 1], action: actions[scene],
      viewpoint: scene > 0 && scene < phrases.length - 1 ? "detail" : "context", spokenPhrase,
    })),
  };
}

const storyPlan = plan("thermos", "Which will stay warm longer?", "the tea from the thermos is still warmer",
  ["Hot tea", "Tea in two cups", "Mug loses heat", "Vacuum gap", "Slower heat loss", "Thermos tea stays warm"],
  ["Pour hot tea", "moves out through the mug", "between its two layers", "slows the transfer of heat", "the tea from the thermos is still warmer"]);
const storyboard = JSON.stringify({ ...draft, storyPlan });
const explanation = draft.scenes.map(scene => scene.narration).join(" ");

const humanPrompt = "What is detachment?";
const humanDraft = {
  title: "Care and choice",
  scenes: [
    { heading: "An example", narration: "Imagine Sam offering a worried friend advice about a job. What if they choose differently?", visual: "core|Sam|Worried friend|Job advice" },
    { heading: "A different decision", narration: "The friend listens and takes the other job. Sam feels disappointed.", visual: "compare|Sam|Wanted one choice|Friend|Took the other job" },
    { heading: "Care with limits", narration: "Detachment here means caring while recognizing the limits on what Sam can control.", visual: "compare|Caring|Offer support|Control|Make the decision" },
    { heading: "Stay connected", narration: "Sam offers to listen even with the disappointment.", visual: "core|Sam|Disappointed|Offers to listen" },
    { heading: "Leave their choice", narration: "Sam can stay close and respect the friend's decision. Detachment has other meanings in other contexts.", visual: "core|Friendship|Stay close|Respect the choice" },
  ],
};
const humanPlan = plan("friend", "What if they choose differently?", "Sam can stay close and respect the friend's decision",
  ["Worried friend", "Job advice", "Took the other job", "Care with limits", "Offers to listen", "Respect the choice"],
  ["offering a worried friend advice", "takes the other job", "caring while recognizing the limits", "offers to listen", "Sam can stay close and respect the friend's decision"]);

async function queueRoundTrips(story: Lesson) {
  const owner = "story-author-fixture";
  const parentRequest = request({ prompt: EXAMPLES[0] });
  const captionRequest = request({
    prompt: "Change the captions", parentId: parentRequest.id, captionOnly: true, captionStyle: "classic", template: "classic",
  });
  const draftRequest = request({ prompt: "Add more detail about the same example.", parentId: parentRequest.id, template: undefined });
  const { enqueue, getJob, work } = await import("../lib/lessons/jobs");
  const queued = enqueue(owner, parentRequest);
  assert.equal(queued.template, "story");
  assert(queued.lesson?.storyPlan);
  await work(async (lesson, dir) => {
    assert.deepEqual(lesson, queued.lesson);
    await Promise.all(["video.mp4", "captions.vtt", "poster.jpg"].map(file => writeFile(path.join(dir, file), "test")));
  });
  assert.equal(getJob(owner, parentRequest.id).status, "done");
  const captions = enqueue(owner, captionRequest);
  assert.equal(captions.template, "story");
  assert.deepEqual(captions.lesson, queued.lesson);
  const pending = enqueue(owner, draftRequest);
  assert.equal(pending.template, "story");
  assert.equal(pending.lesson, undefined);

  const pg = new PGlite();
  try {
    await pg.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE vidlash_app; CREATE SCHEMA vidlash;
      CREATE TABLE public.credit_ledger(user_id text,delta int,kind text,reason text,idempotency_key text UNIQUE);`);
    await pg.exec(await readFile("scripts/db/lesson-jobs.sql", "utf8"));
    await pg.query("INSERT INTO public.credit_ledger VALUES ($1,1000,'adjust','Local fixture',$2)", [owner, randomUUID()]);
    const dialect = new PgDialect();
    const executor = (db: Pick<typeof pg, "query">): LessonExecutor => ({
      execute(statement) {
        const query = dialect.sqlToQuery(statement);
        return db.query(query.sql, query.params);
      },
    });
    const store = new PostgresLessonStore(() => ({
      ...executor(pg), transaction: fn => pg.transaction(tx => fn(executor(tx))),
    }));
    const saved = await store.startIdea(owner, parentRequest);
    assert.equal(saved.template, "story");
    assert.deepEqual(saved.lesson, queued.lesson);
    const claim = await store.claimJob();
    assert(claim);
    const manifest = Object.fromEntries(Object.entries(REQUIRED_LESSON_ARTIFACTS).map(([name, contentType]) =>
      [name, { pathname: lessonArtifactPrefix(claim.attemptId) + name, size: 100, contentType }]));
    assert(await store.completeJob(claim.attemptId, manifest));
    const copy = await store.startIdea(owner, captionRequest);
    assert.equal(copy.template, "story");
    assert.deepEqual(copy.lesson, saved.lesson);
    const revision = await store.enqueuePrepared(owner, draftRequest, story);
    assert.equal(revision.template, "story");
    assert.deepEqual(revision.lesson, story);
  } finally {
    await pg.close();
  }
}

async function main() {
  const temp = await mkdtemp(path.join(tmpdir(), "vidlash-story-test-"));
  Object.assign(process.env, {
    VIDLASH_DATA_DIR: temp, VIDLASH_OFFLINE: "1", VIDLASH_AI_LIVE: "0", VIDLASH_AI_MOCK: "1",
    VIDLASH_LESSON_MODEL: "off", VIDLASH_CHAT_URL: "http://127.0.0.1:1/", VIDLASH_CHAT_MODEL: "fixture",
  });
  const replies: string[] = [];
  const systems: string[] = [];
  const network = mock.method(globalThis, "fetch", async (url: URL, init: RequestInit) => {
    assert.equal(String(url), process.env.VIDLASH_CHAT_URL);
    const next = replies.shift();
    assert.notEqual(next, undefined, "unexpected completion call");
    systems.push(JSON.parse(String(init.body)).messages[0].content);
    return Response.json({ choices: [{ message: { content: next } }] });
  });
  try {
    assert.equal(RequestBody.safeParse(request({ template: "unknown" as never })).success, false);
    assert.equal(RequestBody.parse(request({ template: undefined })).template, undefined);
    assert.equal(prepareLesson(request({ prompt: "What is Stoicism?" }))?.template, "story");
    for (const prompt of EXAMPLES) {
      const classic = prepareLesson(request({ prompt, template: undefined }))!;
      const explicit = prepareLesson(request({ prompt, template: "classic" }))!;
      assert.deepEqual(explicit.scenes, classic.scenes);
      for (const duration of [30, 60] as const) {
        const sample = prepareLesson(request({ prompt, duration }))!;
        assert(sample.storyPlan);
        assert.notEqual(sample.scenes[0].narration, classic.scenes[0].narration);
        assert.deepEqual(prepareLesson(request({
          prompt: duration === 30 ? "Make it longer" : "Make it shorter", template: undefined,
        }), sample)?.storyPlan, prepareLesson(request({ prompt, duration: duration === 30 ? 60 : 30 }))?.storyPlan);
      }
    }
    const pasted = prepareLesson(request({ notes: "Tea cooled on the counter.\nThe mug was still there." }))!;
    assert.equal(pasted.template, "classic");
    assert.equal(pasted.scenes.map(scene => scene.narration).join("\n"), "Tea cooled on the counter.\nThe mug was still there.");
    assert.equal(systems.length, 0);

    process.env.VIDLASH_LESSON_MODEL = "fixture";
    replies.push(explanation, storyboard);
    const story = await writeLesson(request());
    assert.equal(story.template, "story");
    assert.deepEqual(story.storyPlan, storyPlan);
    assert.equal(systems.length, 2);
    assert.match(systems[0], /same action, investigation/);
    assert.match(systems[1], /storyPlan object with version/);
    assert.match(systems[1], /Correct false premises directly/);
    assert(story.scenes.every(scene => scene.visual));

    const brokenPlans: unknown[] = [
      { ...storyPlan, version: 2 },
      { ...storyPlan, beats: storyPlan.beats.map(beat => ({ ...beat, spokenPhrase: "invented phrase" })) },
      { ...storyPlan, beats: storyPlan.beats.map((beat, i) => i === 2 ? { ...beat, initialState: "Different object" } : beat) },
      { ...storyPlan, beats: storyPlan.beats.slice(0, -1) },
      { ...storyPlan, finalAnswer: "A missing outcome." },
    ];
    for (const broken of brokenPlans) {
      assert.equal(validateStoryPlan(broken, story.scenes), undefined);
      assert.equal(parseLesson(JSON.stringify({ ...draft, storyPlan: broken }), "story").storyPlan, undefined);
    }
    const sandbox = (lesson: Lesson) => parseLessonRenderRequest({ attemptId: randomUUID(), lesson, duration: 30 });
    assert.deepEqual(sandbox(story).lesson, story);
    assert.deepEqual(sandbox({ ...story, storyPlan: brokenPlans[0] as StoryPlan }).lesson.scenes, story.scenes);
    assert.equal(sandbox({ ...story, storyPlan: brokenPlans[0] as StoryPlan }).lesson.storyPlan, undefined);
    assert.equal(sandbox(parseLesson(storyboard)).lesson.template, undefined);

    replies.push(explanation, JSON.stringify({ ...draft, storyPlan: brokenPlans[0] }));
    const fallback = await writeLesson(request());
    assert.equal(fallback.storyPlan, undefined);
    assert.deepEqual(fallback.scenes, story.scenes);
    assert.equal(systems.length, 4, "an unusable plan does not spend an extra writer call");
    replies.push(JSON.stringify({ ...draft.scenes[1], narration: "Heat leaves the tea through the mug and warms the surrounding air." }));
    const revision = await writeLesson(request({ prompt: "Rewrite scene 2.", template: undefined }), story);
    assert.equal(revision.template, "story");
    assert.equal(revision.storyPlan, undefined, "edited words invalidate the old cue");
    assert.deepEqual(revision.scenes[0], story.scenes[0]);

    const source = humanTopicContract(humanPrompt)!.sources[0];
    replies.push(JSON.stringify({ ...humanDraft, storyPlan: humanPlan }),
      JSON.stringify({ accepted: true, feedback: "", sourceIds: [source.id] }));
    const human = await writeLesson(request({ prompt: humanPrompt }));
    assert.deepEqual(human.storyPlan, humanPlan);
    assert.deepEqual(human.sources, [source.url]);
    assert.match(systems[5], /Vary scene length/);
    assert.match(systems[5], /Correct a misleading premise/);
    assert.match(systems[6], /Review the supplied video/);
    assert.equal(systems.length, 7);
    assert.deepEqual(replies, []);
    await queueRoundTrips(story);
    assert.equal(systems.length, 7, "prepared paths never call the writer");
  } finally {
    network.mock.restore();
    await rm(temp, { recursive: true, force: true });
  }
  console.log("Story authoring, validation, revisions, and both queues passed.");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
