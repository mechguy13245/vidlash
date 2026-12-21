/** Run with npm run test:captions. All recordings here are synthetic. */
import { strict as assert } from "node:assert";
import { captionPages, captionStyles, createCaptionRenderer, defaultCaptionStyle, layout } from "../lib/lessons/captions";
import { protectedBoundaries } from "../lib/lessons/caption-phrases";
import { normalizeCaptionStyle } from "../lib/lessons/caption-styles";
import { escapeText } from "../lib/lessons/art-tools";
import { captionPhrases, FPS } from "../lib/lessons/media-speech";

const voice = {
  frames: 142,
  cues: [
    { start: 0, end: 24, text: "Up go" },
    { start: 24, end: 106, text: "The faster beam reaches you." },
    { start: 106, end: 142, text: "Which one?" },
  ],
};
const original = structuredClone(voice);
assert.equal(normalizeCaptionStyle(undefined), defaultCaptionStyle);
assert.equal(normalizeCaptionStyle("unsafe"), defaultCaptionStyle);
assert.equal(escapeText("<g> & \0\uD800\uFFFE"), "&lt;g&gt; &amp; ");

// No dropped, duplicated or overlapping words. Every sidecar boundary
// survives a new page grouping, including a short residual word.
for (const style of captionStyles) {
  const pages = captionPages(voice, style);
  assert.equal(style === "classic", pages.length === voice.cues.length);
  const words = pages.flatMap(p => p.tokens);
  assert.equal(words.map(w => w.text).join(" "), voice.cues.map(c => c.text).join(" "));
  for (const sequence of [pages, words]) {
    let cursor = 0;
    for (const { start, end } of sequence) {
      assert.equal(start, cursor);
      assert(end > start);
      cursor = end;
    }
    assert.equal(cursor, voice.frames);
  }
  for (const cue of voice.cues) assert(pages.some(page => page.start === cue.start));
}
assert.deepEqual(voice, original);
for(const style of captionStyles){
  const split=captionPages({cues:[{start:0,end:50,text:"Hold the corner of the map"}]},style);
  assert(split.every(p=>(p.end-p.start)>=.8*FPS));
  assert.equal(split.flatMap(p=>p.tokens).map(t=>t.text).join(" "),"Hold the corner of the map");
}

// Two equal words separated by a pause. The scene ends with silent padding.
const bytes = 24000 * 2 / FPS;
const pcm = Buffer.alloc(60 * bytes);
pcm.fill(31, 0, 8 * bytes);
pcm.fill(31, 14 * bytes, 22 * bytes);
const cues = [{ start: 0, end: 60, text: "Up go" }];
assert.equal(captionPages({ cues, pcm, rate: 24000 }, "pop")[0].tokens[1].start, 14);
assert.equal(captionPages({ cues }, "pop")[0].tokens[1].start, 30);

// A caption page must not turn a short negative or uncertain statement into
// an affirmative fragment. Include pre-existing VTT boundaries, not only new
// phrase groups, and preserve every spoken word and its original clock.
const qualified = [
  { parts: ["and it does not", "prevent pain."], kept: "not prevent pain." },
  { parts: ["and neither suffering nor jealousy", "proves how much someone loves."], kept: "neither suffering nor jealousy proves how much someone loves." },
  { parts: ["This cannot", "guarantee a return."], kept: "cannot guarantee a return." },
  { parts: ["The outcome may", "change with the weather."], kept: "may change with the weather." },
  { parts: ["That won’t", "prevent all mistakes."], kept: "won’t prevent all mistakes." },
  { parts: ["Detachment doesn't", "remove every feeling."], kept: "doesn't remove every feeling." },
  { parts: ["No evidence", "proves that claim."], kept: "No evidence proves that claim." },
];
for (const { parts, kept } of qualified) {
  const narration = parts.join(" ");
  const source = { cues: parts.map((text, i) => ({ start: i * 60, end: (i + 1) * 60, text })) };
  const before = structuredClone(source);
  let timestamps: unknown;
  for (const style of captionStyles) {
    const pages = captionPages(source, style);
    assert(pages.some(page => page.tokens.map(token => token.text).join(" ").includes(kept)),
      `${style} split the qualification in ${narration}`);
    const tokens = pages.flatMap(page => page.tokens);
    assert.equal(tokens.map(token => token.text).join(" "), narration);
    assert.equal(pages[0].start, 0);
    assert.equal(pages.at(-1)!.end, 120);
    if (timestamps) assert.deepEqual(tokens, timestamps, "Style grouping changed word timing");
    timestamps = tokens;
  }
  assert.deepEqual(source, before);
  assert(captionPhrases(narration).some(phrase => phrase.includes(kept)), `VTT split the qualification in ${narration}`);
  assert.equal(captionPhrases(narration).join(" "), narration);
}

const twoSentences = "It does not prevent pain. Care can still matter.";
const phraseSentences = captionPhrases(twoSentences);
assert.equal(phraseSentences.join(" "), twoSentences);
assert(phraseSentences.some(phrase => phrase.endsWith("pain.")), "Do not merge separate statements");
const longClause = "Never " + Array.from({ length: 80 }, () => "assume").join(" ") + ".";
const bounded = captionPhrases(longClause);
assert(bounded.length > 1, "Do not shrink an entire long clause onto one caption page");
assert.equal(bounded.join(" "), longClause);
assert(bounded.every(phrase => phrase.split(/\s+/).length <= 7));
// Even in a long clause, the negation keeps the next two words on its page.
assert.deepEqual([1, 2, 3].map(at => protectedBoundaries(longClause.split(" ")).has(at)), [true, true, false]);

// A long qualified clause may continue on a new page only where the next page
// cannot read as the claim itself: an instruction, a reversal or a quoted thought.
const opensBefore = (text: string, tail: string) =>
  !protectedBoundaries(text.split(" "), { split: true }).has(text.split(" ").length - tail.split(" ").length);
for (const [text, tail] of [
  ["It does not prevent pain.", "not prevent pain."],
  ["It is not about blame.", "about blame."],
  ["Detachment doesn't mean you stop caring.", "stop caring."],
  ["Caring does not mean you have to fix everything.", "have to fix everything."],
  ["It does not mean you cannot heal.", "cannot heal."],
  ["Nothing can guarantee you will not hurt.", "you will not hurt."],
  ["They did not teach dishonesty or that nothing matters.", "that nothing matters."],
  ["You don't have to explain, or apologize.", "or apologize."],
  ["You might examine a judgment like, needing help makes me weak.", "needing help makes me weak."],
  ["You might pause and decide what fits.", "and decide what fits."],
  ["The outcome may change with the weather.", "the weather."],
  ["Cynics did not teach dishonesty, or that nothing matters.", "or that nothing matters."],
  ["It does not mean you failed, or the pain is permanent.", "or the pain is permanent."],
  ["Grief does not make you a failure.", "a failure."],
  ["You may find you cannot sleep.", "cannot sleep."],
  // A condition, time or place never leaves its negation or hedge behind.
  ["You can stop the medication after two weeks.", "after two weeks."],
  ["Do not use this medicine if you are pregnant.", "if you are pregnant."],
  ["It does not prevent pain at all in winter months.", "at all in winter months."],
  ["You can stop the medication, but only after two weeks.", "but only after two weeks."],
  ["You may stop, and only then rest.", "and only then rest."],
  ["Lena may still worry, because detachment does not guarantee freedom from pain.", "from pain."],
  ["Lena may still worry, because detachment does not guarantee freedom from pain.", "does not guarantee freedom from pain."],
  ["Care without trying to control every outcome.", "every outcome."],
]) assert(!opensBefore(text, tail), `${text} must not continue at "${tail}"`);
for (const [text, tail] of [
  ["Lena may still worry, because detachment does not guarantee freedom from pain.", "because detachment does not guarantee freedom from pain."],
  ["It does not prevent pain, and it does not prove love.", "and it does not prove love."],
  ["Love doesn't make it fake, and control doesn't make it real.", "and control doesn't make it real."],
  ["A café can hurt, since a shared routine has changed.", "since a shared routine has changed."],
  ["She might give some, lend it, or decline this time.", "or decline this time."],
  ["No, that is a common misreading.", "a common misreading."],
]) assert(opensBefore(text, tail), `${text} may continue at "${tail}"`);
// Phrase grouping, the WebVTT file and Classic keep a short qualified clause whole.
for (const text of ["You can stop the medication after two weeks.", "Do not use this medicine if you are pregnant.",
  "It does not prevent pain, and it does not prove love."]) {
  const words = text.split(" ");
  assert(words.slice(1).every((_, i) => i === 0 || protectedBoundaries(words).has(i + 1) || i + 1 < 2), text);
  assert.deepEqual(captionPhrases(text).join(" "), text);
  assert.equal(captionPhrases(text).length, 1, `${text} stays one phrase`);
}

// Pop and Marker pages keep one glyph size where an open boundary allows it.
// Grouping never changes a word or its clock, and coverage stays continuous.
const fitted = (text: string) => {
  let at = 0;
  return { cues: captionPhrases(text).map(phrase => {
    const start = at;
    at += Math.round(phrase.length / 14.5 * FPS);
    return { start, end: at, text: phrase };
  }) };
};
const lena = "Lena may still worry, because detachment does not guarantee freedom from pain.";
const lenaPages = (style: "pop" | "marker" | "classic") => captionPages(fitted(lena), style);
for (const style of captionStyles) {
  const pages = lenaPages(style);
  assert.equal(pages.flatMap(page => page.tokens).map(token => token.text).join(" "), lena);
  assert.deepEqual(pages.flatMap(page => page.tokens), lenaPages("classic").flatMap(page => page.tokens));
  pages.forEach((page, i) => assert.equal(page.start, i ? pages[i - 1].end : 0));
  // Pop and Marker use the split rule; Classic keeps phrase grouping whole.
  const blocked = protectedBoundaries(lena.split(" "), { split: style !== "classic" });
  let words = 0;
  for (const page of pages.slice(0, -1)) assert(!blocked.has(words += page.tokens.length), `${style} broke a qualification`);
}
assert.deepEqual(lenaPages("pop").map(page => page.tokens.map(token => token.text).join(" ")),
  ["Lena may still worry,", "because detachment does not guarantee freedom from pain."]);
// Pop pages never separate a condition from the hedge that governs it.
const medicine = "You can stop the medication after two weeks.";
assert(captionPages(fitted(medicine), "pop").some(page =>
  page.tokens.map(token => token.text).join(" ").includes("You can stop the medication after two weeks.")));
// With no open boundary the qualification stays whole, even at a smaller size.
const unbroken = "Stoicism does not require a good person to feel no grief or refuse help.";
assert(captionPages(fitted(unbroken), "pop").some(page =>
  page.tokens.map(token => token.text).join(" ").includes("not require a good person to feel no grief or refuse help.")));

const background = "#1d1438";
const rgb = Buffer.from(background.slice(1), "hex");
const accents = { pop: 0xceff58, marker: 0x7132cf, classic: 0x070b14 };

// Inspect the raw RGB output, including the shadow, not just the text model.
function bounds(pixels: Buffer, accent: number) {
  assert.equal(pixels.length, 1080 * 524 * 3);
  let left = 1080, right = 0, top = 524, bottom = 0, sum = 0, count = 0;
  const rows = new Set<number>();
  const columns = new Set<number>();
  for (let i = 0; i < pixels.length; i += 3) {
    if (pixels[i] === rgb[0] && pixels[i + 1] === rgb[1] && pixels[i + 2] === rgb[2]) continue;
    const x = i / 3 % 1080;
    const y = Math.floor(i / (3 * 1080));
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    rows.add(y);
    columns.add(x);
    if (pixels.readUIntBE(i, 3) === accent) { sum += x; count++; }
  }
  assert(count > 0, "Style accent is absent");
  assert(left >= 94 && right <= 929 && top >= 26 && bottom <= 221, JSON.stringify({ left, right, top, bottom }));
  return { center: sum / count, height: bottom - top + 1,
    emptyRows: bottom - top + 1 - rows.size, emptyColumns: right - left + 1 - columns.size };
}

async function check() {
  for (const style of captionStyles) {
    const accent = accents[style];
    const render = createCaptionRenderer(voice, style, background);
    const first = bounds(await render(1), accent);
    const next = bounds(await render(12), accent);
    if (style === "classic") assert.deepEqual(first, next);
    else {
      assert(first.center < 512 && next.center > 512, "The highlight must follow the current word");
      assert(first.emptyColumns >= 6 && next.emptyColumns >= 6, "Leave space between words at full emphasis");
    }
    assert.equal(await render(19), await render(20), "Identical holds must reuse one raster");
    const blank = await render(voice.frames);
    assert(blank.equals(Buffer.alloc(1080 * 524 * 3, rgb)), "The end frame is exclusive");
    for (const text of ["WWWWWWW WWWWWWW WWWWWWW WWWWWWW", "W".repeat(64), "Été… 6 < 7 & 7 > 6.", "</text><g>"]) {
      const renderWide = createCaptionRenderer({ cues: [{ start: 0, end: 30, text }] }, style, background);
      const page = bounds(await renderWide(1), accent);
      if (text.startsWith("W")) assert(page.emptyRows >= 2, "Two lines should have a clear gap");
    }
    for (const { parts, kept } of qualified) {
      const renderQualified = createCaptionRenderer({ cues: parts.map((text, i) => ({
        start: i * 60, end: (i + 1) * 60, text,
      })) }, style, background);
      const page = bounds(await renderQualified(90), accent);
      if (kept.startsWith("neither")) assert(page.height >= 100,
        "Use the safe caption height instead of shrinking the qualified clause into two small rows");
    }
  }
  assert.deepEqual(voice, original);
for(const style of captionStyles){
  const split=captionPages({cues:[{start:0,end:50,text:"Hold the corner of the map"}]},style);
  assert(split.every(p=>(p.end-p.start)>=.8*FPS));
  assert.equal(split.flatMap(p=>p.tokens).map(t=>t.text).join(" "),"Hold the corner of the map");
}
  // The long qualified sentence used to be one 0.47-scale Pop page.
  for (const style of ["pop", "marker"] as const) {
    for (const page of lenaPages(style)) {
      const { scale, rows } = await layout(page, style);
      const text = page.tokens.map(t => t.text).join(" ");
      // A qualified clause with no safe break stays whole: smaller, still readable.
      const whole = text.startsWith("because detachment does not");
      assert(whole ? scale >= 0.55 && rows.length <= 3 : scale >= 0.68 && rows.length <= 2, `${style} shrank "${text}" to ${scale}`);
    }
  }
  console.log("PASS Remotion page timing, pause handling, qualified clauses, open and closed continuations, consistent Pop and Marker sizes, style accents, safe bounds and escaped captions");
}

check().catch(error => { console.error(error); process.exitCode = 1; });
