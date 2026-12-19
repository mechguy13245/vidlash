import {
  arrow,
  circle,
  coral,
  cyan,
  gold,
  group,
  label,
  line,
  mint,
  opacity,
  path,
  pill,
  rect,
  repeat,
  white,
} from "./art-tools";
import { astronaut, earth, stars, station } from "./art-orbit";
import { clock, progress } from "./motion-clock";
import type { Cue } from "./media-speech";
import type { Lesson } from "./types";
import type { MotionShot } from "./motion";

const space = "#09142b";
function cabin(t: number, fall: number, feet: number) {
  const y = 492 + fall * 90;
  const rim = "#5276a3";
  return (
    rect(0, 0, 1080, 1080, 0, space) +
    rect(20, 48, 1040, 964, 140, "#223451") +
    rect(75, 94, 930, 798, 180, rim, space, 18) +
    rect(114, 133, 852, 720, 165, space, cyan, 8) +
    '<clipPath id="window"><rect x="114" y="133" width="852" height="720" rx="165"/></clipPath><g clip-path="url(#window)">' +
    stars() +
    earth(792 - 180 * t, 1262, 760) +
    "</g>" +
    repeat(4, (i) =>
      group(rect(-66, -14, 132, 28, 14, rim) + line("M-45 0H44", white, 6), 230 + i * 207, 77),
    ) +
    astronaut(495, y, 1.37, -12 + 8 * t) +
    line(`M80 ${927 + fall * 90}H980`, rim, 55) +
    line(`M80 ${909 + fall * 90}H980`, white, 9) +
    opacity(feet, line(`M355 ${y + 350}h-28v54h28`, gold, 9) + circle(327, y + 378, 53, "none", gold, 5))
  );
}

export function orbit(lesson: Lesson, index: number, cues: Cue[], length: number): MotionShot | undefined {
  const context = lesson.scenes.map((s) => s.narration).join(" ");
  const scene = lesson.scenes[index],
    text = scene.narration;
  if (
    !/\bastronauts?\b/i.test(context) ||
    !/\b(?:space station|orbit\w*)\b/i.test(context) ||
    !/\b(?:earth|gravity)\b/i.test(context) ||
    !/\b(?:gravity|float\w*|station|fall\w*|astronaut\w*|orbit\w*|sideways|curving|weightless\w*)\b/i.test(
      text,
    )
  )
    return;
  if (/\b(?:ball|apple|stone|coin)\b/i.test(text) && !/\b(?:station|astronaut|orbit)\w*/i.test(text)) return;
  const at = clock(cues, length);
  const sideways = /sideways|curv\w*|around (?:the )?(earth|planet)|missing the ground/i.test(text);
  const surface = /\b(?:strong|weaker|ground|surface)\b/i.test(text);
  const feet = /feet|floor|push(?:es)? (?:back|against)|fall together/i.test(text);
  const inside = (feet || /\b(?:float\w*|cabin|drift\w*)\b/i.test(text)) && !sideways && !surface;
  const heading = inside
    ? feet
      ? "No push from the floor"
      : "Gravity still pulls. Why float?"
    : sideways
      ? "Falling around Earth"
      : surface
        ? "Gravity reaches the station"
        : "Both are falling";
  return {
    kind: "orbit",
    background: space,
    heading,
    draw(frame) {
      const t = frame / Math.max(1, length - 1);
      if (inside)
        return cabin(
          t,
          feet ? progress(frame, 0, length * 0.55) : 0,
          feet ? progress(frame, at(/feet|push/i, 0.5), 14) : 0,
        );
      const base = rect(0, 0, 1080, 1080, 0, space) + stars();
      if (sideways) {
        const arc = progress(frame, at(/sideways|orbit/i, 0.1), length * 0.72);
        const a = -49 + arc * 160;
        const dir = (a * Math.PI) / 180;
        const x = 510 + Math.sin(dir) * 362,
          y = 554 - Math.cos(dir) * 362;
        return (
          base +
          earth(510, 554, 241) +
          opacity(0.35, circle(510, 554, 362, "none", mint, 6)) +
          (arc ? line(`M236.8 316.5A362 362 0 0 1 ${x} ${y}`, mint, 9) : "") +
          group(
            arrow(0, 40, 0, 111, coral, 10) + arrow(110, 0, 191, 0, gold, 10) + station(0, 0, 0.31),
            x,
            y,
            1,
            a,
          )
        );
      }
      const force = progress(frame, at(/gravity|pull/i), 20);
      const both = progress(frame, at(/astronaut|both/i, 0.3), 18);
      const y = 233 + (surface ? 0 : 118 * progress(frame, at(/fall/i, 0.45), length * 0.38));
      return (
        base +
        earth(535, 1450, 790) +
        station(surface ? 506 : 319, y, surface ? 1.12 : 0.73) +
        (surface
          ? opacity(
              force,
              arrow(508, y + 127, 508, y + 356, coral, 19) + pill("Gravity", 706, 489, 265, coral, 48),
            )
          : astronaut(761, y, 0.77, 6) +
            opacity(force, arrow(319, y + 118, 355, y + 305, coral, 16)) +
            opacity(both, arrow(761, y + 185, 730, y + 370, coral, 16))) +
        pill("Earth", 505, 892, 240, white, 51)
      );
    },
  };
}

const wood = "#2b1922",
  paper = "#f9dc9c",
  type = "#612a24";
function page(amount: number) {
  return (
    rect(-112, -144, 233, 310, 7, "#996042") +
    rect(-118, -156, 234, 310, 7, paper, wood, 5) +
    opacity(0.4, rect(-97, -134, 191, 267, 2, "none", "#ab6139", 3)) +
    opacity(Math.min(1, amount * 9), label("ABC", 0, -91, 163, 66, type)) +
    repeat(7, (i) => {
      const w = (i % 3 === 2 ? 99 : 147) * Math.min(1, Math.max(0, amount * 8 - 1 - i));
      return w ? line(`M-76 ${-34 + 22 * i}h${w}`, type, 9) : "";
    })
  );
}

function typeBlock(letter: string, inked: number) {
  return (
    rect(-86, -96, 172, 213, 12, "#746b71", wood, 8) +
    rect(-86, -108, 172, 199, 10, "#d7c9b4", wood, 8) +
    rect(-68, -91, 136, 158, 5, "#928b82") +
    '<g transform="scale(-1 1)">' +
    label(letter, 0, -14, 130, 150, inked > 0.5 ? wood : white) +
    "</g>"
  );
}

function forme(amount: number, inked: number) {
  return (
    rect(-371, -185, 742, 370, 26, "#9d5640", wood, 10) +
    rect(-337, -150, 674, 300, 16, wood) +
    repeat(3, (i) => {
      const u = progress(amount, i / 3, 1 / 3);
      return group(typeBlock("ABC"[i], inked), (1 - i) * 206, -132 * (1 - u), 0.94, 9 * (1 - u));
    })
  );
}

function volume(i: number) {
  const cover = [coral, "#6ed3bb", gold][i];
  return (
    rect(-109, -116, 226, 274, 18, cover, wood, 7) +
    rect(-101, -137, 215, 270, 14, white, wood, 7) +
    rect(-107, -159, 210, 271, 12, cover, wood, 7) +
    line("M-73 -151V104", wood, 5) +
    rect(-45, -107, 117, 94, 4, paper) +
    label("ABC", 12, -61, 97, 49, wood)
  );
}

export function printing(lesson: Lesson, index: number, cues: Cue[], length: number): MotionShot | undefined {
  const context = lesson.scenes.map((s) => s.narration).join(" ");
  const scene = lesson.scenes[index],
    text = scene.narration;
  if (
    !/movable (?:metal )?type/i.test(context) ||
    !/\b(?:press\w*|print\w*)\b/i.test(context) ||
    !/cop(?:y|ies|ied)|printing|letters|price|book\w*|paper|type|setup/i.test(text)
  )
    return;
  const at = clock(cues, length);
  const manual = /by hand|\bscribe\b/i.test(text);
  const setting = /typesetter|raised letters|movable (?:metal )?type/i.test(text);
  const setup = /\bsetup\b|shared across/i.test(text);
  const price = /\bprice\w*\b/i.test(text);
  const books = /own|cheaper|compet\w*/i.test(text);
  const heading = manual ? "What would a second copy take?" : scene.heading;
  return {
    kind: "printing",
    background: wood,
    heading,
    draw(frame) {
      const base =
        rect(0, 0, 1080, 1080, 0, wood) +
        repeat(8, (i) => rect(0, i * 117 + 61, 1080, 111, 2, i % 2 ? "#38232a" : "#402429")) +
        repeat(6, (i) => opacity(0.35, line(`M0 ${93 + i * 173}q97 -11 220 6t370 0t510 4`, "#895041", 5)));
      if (manual) {
        const start = at(/again|scribe/i, 0.4);
        const first = 0.2 + 0.8 * progress(frame, 0, start),
          second = progress(frame, start, length * 0.45);
        const x = second ? 719 : 289;
        const amount = Math.min(0.999, second || first);
        const position = amount * 8;
        return (
          base +
          group(page(first), 289, 526, 1.52, -6) +
          group(page(second), 719, 526, 1.52, 5) +
          group(
            path(
              "M0 0Q35 -95 32 -195Q36 -273 114 -316Q157 -220 100 -151L117 -146Q68 -126 0 0",
              white,
              wood,
              5,
            ) +
              line("M0 0L91 -257", gold, 7) +
              circle(0, 0, 9, wood),
            x - 98 + 200 * (position % 1),
            386 + Math.floor(position) * 36,
            1,
            12,
          )
        );
      }
      if (setup || price || books) {
        const share = progress(frame, at(/shared|across|spread/i, 0.31), length * 0.29);
        const buy = progress(frame, at(/price|buyers/i, 0.32), 22);
        const row = repeat(3, (i) => {
          const x = 220 + i * 289;
          const enter = books ? progress(frame, at(/cheaper|more/i, 0.38) + i * 9, 26) : 0;
          return group(books ? volume(i) : page(1), x, 555 - 50 * enter, 1 + 0.12 * enter, -4 + 4 * i);
        });
        if (setup)
          return (
            base +
            row +
            opacity(progress(frame,at(/setup|once/i),16),label("One setup", 509, 145, 750, 65, gold)) +
            repeat(
              3,
              (i) =>
                rect(509 + (i - 1) * (200 + 89 * share) - 99, 224 + 88 * share, 198, 48, 9, gold) +
                pill("Paper + ink", 220 + i * 289, 811, 266, white, 35),
            )
          );
        if (price)
          return (
            base +
            row +
            pill("Printer’s cost", 508, 223, 549, paper, 61) +
            opacity(buy, pill("Buyer’s price", 508, 881, 549, mint, 61))
          );
        return (
          base +
          row +
          opacity(
            share,
            repeat(3, (i) =>
              group(
                line("M-81 20h162", gold, 9) + line("M-48 44h96", gold, 8),
                220 + i * 289,
                793,
                1,
                -4 + 4 * i,
              ),
            ),
          )
        );
      }
      const set = setting ? progress(frame, at(/printers|movable|pieces|typesetter/i, 0.15), length * 0.43) : 1;
      const print = at(/pressed|pressing|press /i, 0.14);
      const again = at(/fresh|another|next/i, 0.54);
      const press = setting
        ? 0
        : progress(frame, print, 10) -
          progress(frame, print + 13, 10) +
          progress(frame, again, 10) -
          progress(frame, again + 13, 10);
      return (
        base +
        group(forme(set, setting ? 0 : 1), 509, 358 + press * 122, 0.98) +
        (setting
          ? label("Raised letters", 509, 787, 758, 73, paper)
          : repeat(3, (i) => {
              const f = [print, again, at(/each extra|repeat/i, 0.77)][i];
              const printed = progress(frame, f + 8, 16);
              return group(page(printed), 226 + i * 282, 784 + 55 * (1 - printed), 0.98, -5 + 5 * i);
            }))
      );
    },
  };
}
