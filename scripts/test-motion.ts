import assert from "node:assert/strict";
import sharp from "sharp";
import { motionShot, timedSteps } from "../lib/lessons/motion";
import { projection } from "../lib/lessons/motion-lab";
import { originalTiming } from "../lib/lessons/caption-retime";
import { storyboardFeedback } from "../lib/lessons/editor";
import { frames, WIDTH, HEIGHT } from "../lib/lessons/media-frames";
import { CAPTION_STYLES } from "../lib/lessons/caption-styles";
import { svg } from "../lib/lessons/art-tools";
import type { Lesson } from "../lib/lessons/types";

const lesson = (...rows: string[][]): Lesson => ({
  mode: "generated",
  title: "Test",
  sources: [],
  scenes: rows.map(([narration, visual]) => ({ heading: "Example", narration, visual })),
});
const cue = (text: string, start = 0, end = 180) => ({ text, start, end });
const shot = (item: Lesson, i: number, cues = [cue(item.scenes[i].narration)]) =>
  motionShot(item, i, cues, 180);
const setup = lesson(
  ["A lamp, a toy dinosaur and a wall.", "shadow|far"],
  ["The lamp and wall stay put. Only the toy will slide toward the lamp.", "compare|Lamp|Fixed|Toy|Moves"],
  ["Will its shadow get bigger or smaller?", "choice|Bigger|Smaller"],
  ["The shadow grows. Light spreads in straight lines.", "shadow|near"],
  ["Back near the wall the shadow shrinks.", "shadow|far"],
);
async function main() {
  assert.match(storyboardFeedback("Predict the shadow", setup)!, /second scene/);
  const question = shot(setup, 2)!;
  assert.equal(question.draw(0), question.draw(179), "a prediction must not give away the change");
  assert.match(question.draw(0), />Bigger<.*>Smaller</);
  const opening = shot(setup, 0)!;
  assert.equal(opening.kind, "shadow");
  assert.match(opening.draw(0), />Toy<.*>Wall</);
  assert(projection(347) > projection(510));
  const reveal = shot(setup, 3, [cue("Look here.", 0, 30), cue("The shadow grows.", 30)])!;
  assert.match(reveal.draw(0), /translate\(510 488\)/);
  assert.match(reveal.draw(29), /translate\(510 488\)/);
  assert.doesNotMatch(reveal.draw(45), /translate\(510 488\)/);
  assert.match(reveal.draw(60), /translate\(347 488\)/);
  assert.match(shot(setup, 4)!.draw(179), /translate\(510 488\)/);
  const quizFirst = lesson(
    ["Will the shadow get bigger or smaller?", "choice|Bigger|Smaller"],
    ["The shadow grows.", "shadow|near"],
  );
  assert.match(shot(quizFirst, 0)!.draw(179), /translate\(510 488\)/);
  assert.match(shot(quizFirst, 1)!.draw(0), /translate\(510 488\)/);
  assert.match(shot(quizFirst, 1)!.draw(179), /translate\(347 488\)/);
  const mixed = lesson(
    ["A water tower is ahead on your map.", "flow|Map|Tower"],
    ["Rails are parallel.", "perspective|tracks"],
    ["Bananas grow in bunches.", "flow|Banana|Bunch"],
  );
  assert.equal(shot(mixed, 1)?.kind, "perspective");
  assert.equal(shot(mixed, 2), undefined);
  for (const lines of [
    ["Light bends as it moves from air into water.", "The straw looks broken, but it is straight."],
    ["Light bends.", "It slows in water."],
  ]) {
    const pasted = lesson(...lines.map((text) => [text, ""]));
    pasted.mode = "notes";
    for (const i of pasted.scenes.keys()) assert.equal(shot(pasted, i)?.kind, "refraction");
  }
  const data = lesson(
    ["Order these values.", "numberline|16|4|1"],
    ["The median is four.", "flow|Order|Middle"],
    ["Divide the sum by three and the mean is seven.", "flow|Divide|Average"],
  );
  const chart = shot(data, 2)!;
  assert.equal(chart.kind, "statistics");
  assert.match(chart.draw(179), />21 ÷ 3<.*>= 7</);
  assert.doesNotMatch(shot(data, 0)!.draw(0), />= 7</);
  assert.equal(shot(lesson(["Guess the mean?", "choice|A|B"]), 0), undefined);
  assert.equal(shot(lesson(["It is a station on a rail line.", "flow|Platform|Train"]), 0), undefined);
  assert.equal(shot(lesson(["Plot the median.", "numberline|0|0|10"]), 0), undefined);
  const map = shot(lesson(["The water tower is ahead. Turn the map toward it.", "flow|Map|Tower"]), 0)!;
  assert.equal(map.kind, "map");
  assert.notEqual(map.draw(0), map.draw(160));
  const rails = shot(
    lesson(["A sleeper twice as far fills about half the angle.", "perspective|tracks"]),
    0,
  )!;
  assert.match(rails.draw(90), /About.*half/);
  const astronaut = shot(
    lesson(["An astronaut and the space station fall toward Earth.", "flow|Station|Earth"]),
    0,
  )!;
  const press = shot(lesson(["The printer sets movable type to make a book.", "flow|Type|Book"]), 0)!;
  const reading = lesson(
    ["The minute hand points at nine. It is not three o'clock.", "compare|Minute|9|Hour|Near 3"],
    ["Is it quarter to three or quarter to four?", "choice|2:45|3:45"],
    ["So the clock reads two forty-five. That is a quarter to three.", "core|2:45|Quarter to three"],
    ["The hour hand lands on three, making three o'clock.", "flow|2:45|Plus 15 minutes|3 o'clock"],
  );
  for (const i of [0, 1, 3]) assert.equal(shot(reading, i), undefined);
  const dial = shot(reading, 2, [cue("So the clock reads two", 0, 60), cue("forty-five.", 60)])!;
  assert.equal(dial.kind, "clock");
  assert.equal(dial.draw(0), dial.draw(59));
  assert.doesNotMatch(dial.draw(59), /rotate\(82\.5\)|>45</);
  assert.match(dial.draw(80), /rotate\(82\.5\).*rotate\(270\)/);
  assert.match(dial.draw(179), />2<.*>:<.*>45</);
  assert.notEqual(dial.draw(80), dial.draw(179));
  const precise = shot(lesson(["The analogue clock reads 12:07.", "core|12:07"]), 0)!;
  assert.match(precise.draw(179), /rotate\(3\.5\).*rotate\(42\).*?>07</);
  const words = shot(lesson(["The clock face shows a quarter to twelve.", "flow|Hour|Minutes"]), 0)!;
  assert.match(words.draw(179), /rotate\(352\.5\).*rotate\(270\)/);
  for (const row of [
    ["The ratio is 2:45.", "core|2:45"],
    ["The digital clock reads 2:45.", "core|2:45"],
    ["The minute hand points at nine.", "flow|Minute hand|Nine"],
    ["The clock face doesn't show quarter past two.", "flow|Hour|Minutes"],
    ["The clock face shows two thirty-five.", "flow|Hour|Minutes"],
    ["On a clock face, two fifteen-minute steps make half an hour.", "flow|Steps|Total"],
    ["The analogue clock reads 2:60.", "core|2:60"],
    ["The clock face shows 2:45.", "core|3:15"],
    ["The clock face shows 2:45.", "choice|2:45|3:45"],
    ["The clock face shows 2:45.", ""],
  ]) assert.equal(shot(lesson(row), 0), undefined, row[0]);
  for (const s of [opening, question, reveal, map, rails, astronaut, press, chart, dial]) {
    for (const f of [0, 80, 179]) {
      const drawing = s.draw(f);
      assert.doesNotMatch(drawing, /NaN|Infinity|undefined/);
      const pixels = await sharp(Buffer.from(svg(drawing, true)))
        .removeAlpha()
        .raw()
        .toBuffer();
      assert.equal(pixels.length, WIDTH * WIDTH * 3);
    }
  }
  assert.deepEqual(
    timedSteps(
      "flow|Root|Stem|Flower",
      [cue("The stem", 43, 70), cue("a flower", 82, 120)],
      [0, 30, 60],
      120,
    ),
    [0, 43, 82],
  );
  const example = lesson(["One < two & three.", "flow|One|Two"], ["Next.", "flow|Next|Done"]);
  const vtt =
    "WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nOne &lt; two\n\n00:00:01.000 --> 00:00:02.000\n&amp; three.\n\n00:00:02.000 --> 00:00:03.000\nNext.\n";
  assert.deepEqual(
    originalTiming(example, vtt).map((v) => v.frames),
    [60, 30],
  );
  for (const invalid of [
    vtt.replace("two", "six"),
    vtt.replace("02.000", "03.000"),
    vtt + "extra",
    vtt.slice(0, -8),
  ]) {
    assert.throws(() => originalTiming(example, invalid));
  }
  let art: Buffer | undefined;
  const captions: Buffer[] = [];
  for (const style of CAPTION_STYLES) {
    let poster: Buffer | undefined;
    const parts: Buffer[] = [];
    const scene = lesson(["A toy dinosaur and its shadow.", "shadow|far"]);
    for await (const part of frames(
      scene,
      [{ frames: 30, cues: [cue(scene.scenes[0].narration, 0, 30)] }],
      async (bytes) => {
        poster = bytes;
      },
      async () => {},
      style,
    )) {
      parts.push(part);
      if (parts.length === 3) break;
    }
    assert.equal(poster?.length, WIDTH * HEIGHT * 3);
    assert(poster?.equals(Buffer.concat(parts)));
    assert.equal(parts[0].length, 316 * WIDTH * 3);
    assert.equal(parts[2].length, 524 * WIDTH * 3);
    assert(!art || art.equals(parts[1]), "changing captions must leave the illustration intact");
    assert(captions.every((buf) => !buf.equals(parts[2])));
    art = parts[1];
    captions.push(parts[2]);
  }
  console.log(
    "PASS motion treatments, clock readings, cue anchors, prediction, poster, disjoint captions and restyle timing",
  );
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
