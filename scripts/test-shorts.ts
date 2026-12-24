import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mock } from "node:test";
import { mockFactSheet, mockHooks, mockScript } from "../lib/ai/agents/mock";
import { lintScript } from "../lib/ai/lint";
import { characterBible, sceneBudgets } from "../lib/ai/playbook";
import { diagram } from "../lib/lessons/art-diagrams";
import { demonstration } from "../lib/lessons/demonstrations";
import { editorialIssue, storyboardFeedback } from "../lib/lessons/editor";
import { FPS } from "../lib/lessons/media-speech";
import { revealFrames } from "../lib/lessons/media-frames";
import { parseLesson, prepareLesson, writeLesson } from "../lib/lessons/author";
import { shortsCases } from "./shorts-cases";

async function main() {
  assert.equal(shortsCases.length, new Set(shortsCases.map(([id]) => id)).size);
  for (const length of [30, 60, 150, 300, 510, 1800]) {
    for (let layers = 1; layers <= 6; layers++) {
      for (const opening of [true, false]) {
        const at = revealFrames(length, layers, opening);
        assert.equal(at[0], 0);
        assert.equal(at.length, layers);
        assert(at.every((v, i) => v < length && (i === 0 || v > at[i - 1])));
        if (layers > 1) assert(at[1] <= (opening ? FPS : 3 * FPS));
      }
    }
  }
  assert(!demonstration("numberline", ["3", "3", "9"]));
  assert(!demonstration("numberline", ["0", "-4", "100"]));
  assert(!demonstration("numberline", ["4.5", "9", "100"]));
  assert(!demonstration("choice", ["Yes", "yes"]));
  assert(!demonstration("perspective", ["anything"]));
  assert(!demonstration("contrast", ["<script>"]));
  assert(!demonstration("shadow", ["near", "far"]));
  const draw = (visual: string, narration = "See the drawing.") =>
    diagram({ heading: "Try it", visual, narration }).join("");
  assert.match(draw("numberline|13|2|3"), /M130 616.*M204\.54\d+ 616.*M950 616/);
  assert.match(draw("perspective|tracks"), /Vanishing.*point/);
  assert.match(draw("choice|Yes|No"), />Yes<.*>No</);
  assert(!draw("choice|<image>|No").includes("<image>"));
  assert.equal(draw("contrast|STOP").match(/>STOP</g)?.length, 2);
  assert.notEqual(draw("shadow|near"), draw("shadow|far"));
  assert.match(
    draw("flow|A|B", "The station and astronaut travel sideways as they fall toward Earth."),
    /Curved path/,
  );
  assert(!draw("flow|A|B", "The train station is down the road.").includes("Curved path"));
  assert.match(draw("flow|A|B", "A scribe copied this page by hand."), /Write each line again/);
  assert.match(
    draw("core|A|B|C", "Rotate the map until the line points at the tower."),
    /In line with the tower/,
  );
  assert.match(draw("flow|A|B", "An island has water all around it."), /Water all around/);
  assert.match(draw("flow|A|B", "Look at the gap in the mug handle."), /Space inside the handle/);
  assert.match(draw("", 'In the sentence "Birds sing" find the verb.'), />Birds sing</);
  const quiz = diagram({ heading: "Grammar", visual: "", narration: "Which sentence works, “We ran” or “We run”?" });
  assert.match(quiz[0], />A<.*>We ran<.*>B<.*>We run</);
  assert(!draw("", 'Did the sign say "Turn left" or "Turn right"?').includes("Your pick?"));
  assert(!draw("", 'Does the verb need "is" or "are"?').includes("Your pick?"));
  assert(!draw("", 'Read the paragraph: "Birds sing').includes(">Birds sing<"));
  const summary = "The wind carried the seeds over the hill and into the green valley beyond it.";
  const [cards] = diagram({ heading: "Compare", visual: "", narration: `Which sentence works, "${summary}" or "Seeds fell."?` });
  assert.equal(Array.from(cards.matchAll(/<text [^>]*>([^<]*)<\/text>/g), (m) => m[1]).join(" "), summary + " Seeds fell.");
  assert(editorialIssue("Stand between two rails and look down the line."));
  assert(editorialIssue("A kilogram is an amount of weight."));
  assert(!editorialIssue("Never stand on the tracks. Look at the drawing."));
  assert(!editorialIssue("A kilogram measures mass."));
  console.log("PASS staged diagrams, bounded examples, visual timing and editorial checks");

  for (const duration of [30, 60] as const) {
    const input = {
      topic: "checks",
      duration,
      tone: "eli5" as const,
      character: characterBible({ kind: "preset", presetId: "dad" }),
    };
    const budgets = sceneBudgets(input.duration, input.tone);
    assert.equal(budgets.reduce((total, scene) => total + scene.seconds, 0), duration);
    const facts = mockFactSheet(input, "https://example.test");
    const script = mockScript(input, mockHooks(input)[1], budgets);
    const final = script.scenes[script.scenes.length - 1];
    assert.match(final.dialogue, /only matching orders reach the kitchen\.$/);
    assert.equal(final.exit_hook, "");
    assert.equal(script.loop_line, "");
    assert(!lintScript(script, budgets, facts).some(issue => issue.scene_id === final.scene_id));
    const withSignOff = {
      ...script,
      scenes: [
        ...script.scenes.slice(0, -1),
        { ...final, dialogue: "Thanks for watching. Follow for more.", exit_hook: "What comes next?" },
      ],
    };
    const issues = lintScript(withSignOff, budgets, facts).filter(issue => issue.scene_id === final.scene_id);
    assert(issues.some(issue => issue.rule === "closing"));
    assert(issues.some(issue => issue.rule === "exit_hook"));
  }

  const scenes = [
    {
      heading: "The setup",
      narration: "A lamp shines on a toy near a white wall. The toy blocks the beam of light.",
      visual: "shadow|far",
    },
    {
      heading: "Make a prediction",
      narration: "What happens if the toy moves closer to the lamp? Will its shadow grow larger or smaller?",
      visual: "choice|Larger|Smaller",
    },
    {
      heading: "The result",
      narration:
        "The shadow gets larger. The toy blocks a wider fan of rays, leaving more of the wall in darkness.",
      visual: "shadow|near",
    },
    {
      heading: "Move it back",
      narration: "Move the toy back toward the wall, and the shadow gets smaller again.",
      visual: "shadow|far",
    },
  ];
  const response = JSON.stringify({ title: "Changing shadows", scenes });
  const good = parseLesson(response);
  const themed = parseLesson(JSON.stringify({ title: good.title, scenes, theme: "parchment" }));
  assert.deepEqual(themed, { ...good, theme: "parchment" });
  for (const theme of ["#000000", "__proto__", { background: "#000000" }])
    assert.deepEqual(parseLesson(JSON.stringify({ title: good.title, scenes, theme })), good);
  const revision = prepareLesson({
    id: randomUUID(), duration: 30, prompt: "Changing shadows",
    notes: "The lamp stays in place. Moving the toy changes the shadow.",
  }, themed);
  assert.equal(revision?.theme, "parchment");
  assert.deepEqual(parseLesson(response.replaceAll("|", " | ")), good);
  const prompt = "Let me guess with a two-choice quiz before showing how a toy casts a shadow.";
  assert(!storyboardFeedback(prompt, good));
  const premature = response.replace(
    "A lamp shines on a toy near a white wall.",
    "Now we move the toy toward the lamp.",
  );
  assert(storyboardFeedback(prompt, parseLesson(premature)));
  const blank = response.replace("choice|Larger|Smaller", "");
  assert(storyboardFeedback(prompt, parseLesson(blank)));
  const signOff = JSON.stringify({
    title: good.title,
    scenes: [...scenes.slice(0, -1), { ...scenes[3], narration: "Thanks for watching. Follow for more." }],
  });
  const practice = JSON.stringify({
    title: good.title,
    scenes: [...scenes.slice(0, -1), {
      ...scenes[3],
      narration: "Now try the reverse. What happens to the shadow when the toy moves away from the lamp?",
    }],
  });
  const replies = [
    "Use a lamp and a toy.", premature, response,
    "Use a lamp and a toy.", blank, "fail",
    "Use a lamp and a toy.", signOff, practice,
  ];
  process.env.VIDLASH_CHAT_URL = "http://127.0.0.1:48593/v1/chat/completions";
  process.env.VIDLASH_CHAT_MODEL = "test";
  process.env.VIDLASH_LESSON_MODEL = "test";
  const endpoint = mock.method(globalThis, "fetch", async (url: URL, options: RequestInit) => {
    const body = JSON.parse(String(options.body));
    assert.equal(url.href, process.env.VIDLASH_CHAT_URL);
    assert(body.max_tokens >= 2048);
    const content = replies.shift();
    if (content === "fail") return new Response(null, { status: 503 });
    if (content === response) assert.match(body.messages[1].content, /perform the action in a later scene/);
    if (content === signOff) assert.match(body.messages[0].content, /Resolve the opening question/);
    if (content === practice) assert.match(body.messages[1].content, /Replace the final scene's sign-off/);
    return Response.json({ choices: [{ message: { content } }] });
  });
  try {
    const req = { id: randomUUID(), prompt, duration: 30 as const };
    // A missing chart previously borrowed made-up counts from a related
    // reference. Reject it before either matching or writing a lesson.
    for (const prompt of [
      "Why does my chart have a gap at the start?",
      "Explain the last line of my code.",
      "Read this screenshot.",
      "Explain why this line on the chart I forgot to attach suddenly drops.",
      "Can you summarize the attached document?",
      "What does the arrow in our diagram show?",
      "Describe the image I just uploaded.",
    ]) {
      await assert.rejects(writeLesson({ ...req, prompt }), /Paste the words or describe what you saw or heard/);
    }
    for (const prompt of ["What does this mean?", "Which one is best?"])
      await assert.rejects(writeLesson({ ...req, prompt }), /Add a subject/);
    assert.equal(endpoint.mock.callCount(), 0);
    for (const prompt of [
      "What is a bar graph?",
      "Why does my photograph fade in the sunlight?",
      "Explain my chart: Monday sold seven, Tuesday sold three.",
      "What does this sign mean? “No through road”",
      "Why does my code crash when I divide by zero?",
      "How do I label my chart?",
      "What is mean?",
      "Explain the paragraph in my essay.\nPlants use light to make sugars.",
    ]) assert.equal(prepareLesson({ ...req, prompt }), undefined, prompt);
    assert.deepEqual((await writeLesson(req)).scenes, good.scenes);
    assert.deepEqual((await writeLesson(req)).scenes, parseLesson(blank).scenes);
    assert.deepEqual((await writeLesson(req)).scenes, parseLesson(practice).scenes);
    const pasted = await writeLesson({ ...req, notes: "Look at its shadow.\nThanks for watching." });
    assert.equal(pasted.scenes.at(-1)?.narration, "Thanks for watching.");
    assert.equal(replies.length, 0);
  } finally {
    endpoint.mock.restore();
  }
  console.log("PASS Creator closure checks, teaching closure repair, pasted script preservation and optional repair outage");
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
