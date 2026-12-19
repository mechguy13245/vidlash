import {
  arrow,
  circle,
  coral,
  gold,
  group,
  ink,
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
import { demonstration } from "./demonstrations";
import type { Lesson } from "./types";
import type { Cue } from "./media-speech";
import type { MotionShot } from "./motion";
import { clock, progress } from "./motion-clock";

function shape(visual: string) {
  const [kind, ...parts] = visual.split("|").map((s) => s.trim());
  return demonstration(kind, parts);
}

const plum = "#211637";
const plumWall = "#3c2656";
const lamp = 150,
  screen = 808,
  centre = 488;
const far = 510,
  near = 347;
export function projection(x: number) {
  return (screen - lamp) / (x - lamp);
}

function toy(dinosaur: boolean, silhouette = false) {
  const color = silhouette ? plumWall : "#52e2ac";
  const edge = silhouette ? plumWall : plum;
  if (!dinosaur) return circle(0, 0, 84, color, edge, 6) + (silhouette ? "" : circle(-27, -29, 16, white));
  return (
    path(
      "M-88 1Q-69 20 -53 -4L-43 -22Q-30 -44 -15 -38L-1 -73Q5 -88 32 -85L69 -74Q79 -71 77 -50L74 -32Q71 -23 43 -25L36 -25L32 -5L58 7L54 20L29 13L22 37L36 73L29 85H4L-7 47L-19 46L-34 85H-59L-47 35Q-78 31 -88 1Z",
      color,
      edge,
      6,
    ) +
    path(
      "M-55 -7L-71 -26L-45 -23L-51 -47L-27 -39L-27 -61L-10 -52L-12 -74L1 -70L-13 -34L-36 -20Z",
      silhouette ? edge : "#ff9764",
      edge,
      4,
    ) +
    (silhouette
      ? ""
      : path("M27 -22Q5 -8 -6 33L7 73H25L16 37Z", "#acffd6") +
        circle(31, -63, 11, white) +
        circle(34, -63, 7, plum) +
        circle(65, -58, 3, plum) +
        line("M46 -43H74", plum, 4) +
        circle(-31, -7, 8, "#209588") +
        circle(-14, -19, 5, "#209588"))
  );
}

export function experiment(
  lesson: Lesson,
  index: number,
  cues: Cue[],
  length: number,
): MotionShot | undefined {
  const scenes = lesson.scenes;
  const plan = scenes.map((s) => shape(s.visual));
  const first = plan.find((s) => s?.kind === "shadow");
  if (!first) return;
  const scene = scenes[index],
    current = plan[index];
  const context = scenes.map((s) => s.narration).join(" ");
  if (current && current.kind !== "shadow" && current.kind !== "choice") return;
  if (
    current?.kind !== "shadow" &&
    !/\b(?:light|shadow|lamp|toy|wall|closer|farther|smaller|bigger|blocker|bulb)\b/i.test(scene.narration)
  )
    return;
  const dinosaur = /\bdinosaur\b/i.test(context);
  const choice = current?.kind === "choice" ? current.options : undefined;
  const prediction = plan.findIndex((s) => s?.kind === "choice");
  const before = prediction >= 0 && index <= prediction;
  // Ignore a premature answer state on or before a prediction.
  const setup = plan.slice(0, Math.max(0, prediction)).find((s) => s?.kind === "shadow");
  const initial = prediction < 0 ? first.close : (setup?.close ?? !first.close);
  const from = plan.slice(prediction + 1, index).findLast((s) => s?.kind === "shadow")?.close ?? initial;
  const to = before || current?.kind !== "shadow" ? from : current.close;
  const move = from !== to;
  const at = clock(cues, length);
  const start = at(/\b(?:grow\w*|shrink\w*|bigger|smaller|slides?|closer|back|toward\w*|moves?|larger)\b/i);
  const direction = at(/\b(?:slide|toward|only|moves?)\b/i, 0.38);
  const aim = /towards? (?:the )?(lamp|light|bulb)/i.test(scene.narration);
  const showRays = move || (!before && /\b(?:light|spread|ray\w*)\b/i.test(scene.narration));
  const heading = choice
    ? "What happens next?"
    : move
      ? to
        ? "Closer to the light"
        : "Back toward the wall"
      : !index && prediction > 0
        ? "Will the shadow change?"
        : aim
          ? "Only the toy moves"
          : scene.heading;
  return {
    kind: "shadow",
    background: plum,
    heading,
    draw(frame) {
      const change = progress(frame, start, Math.min(30, (length - start) * 0.75));
      const x = (from ? near : far) + ((to ? near : far) - (from ? near : far)) * change;
      const scale = projection(x),
        extent = scale * 86;
      const old = projection(from ? near : far) * 86;
      const rays = showRays ? progress(frame, move ? 0 : at(/rays|light|spread/i), 15) : 0;
      const directionCue = aim && !move && !choice ? progress(frame, direction, 16) : 0;
      const glow = index ? 1 : progress(frame, 0, 33);
      const trace = progress(frame, at(/straight|spread|narrow/i, 0.36), Math.min(43, length * 0.26));
      const beam = showRays
        ? repeat(2, (i) => {
            const width = i ? extent : -extent;
            return opacity(
              4 * trace * (1 - trace),
              circle(lamp + trace * (screen - lamp), centre + width * trace, 13, white, "#bb3d1f", 5),
            );
          })
        : "";
      return (
        rect(0, 0, 1080, 1080, 0, plum) +
        '<defs><linearGradient id="beam"><stop stop-color="#fffaac"/><stop offset="1" stop-color="#ff944b" stop-opacity=".35"/></linearGradient><linearGradient id="wall" x2="0" y2="1"><stop stop-color="#ff9a57"/><stop offset=".35" stop-color="#ffea95"/><stop offset=".65" stop-color="#fff5c0"/><stop offset="1" stop-color="#ff8e57"/></linearGradient></defs>' +
        circle(535, 468, 453, "#302048") +
        rect(30, 847, 1020, 36, 18, plumWall) +
        line("M63 847H1012", "#7b567c", 5) +
        path("M150 488L644 125V847Z", "url(#beam)") +
        rect(642, 115, 336, 732, 28, "url(#wall)", "#ffb858", 10) +
        group(`<g transform="scale(.57 1)">${toy(dinosaur, true)}</g>`, screen, centre, scale) +
        (move
          ? opacity(
              0.74 * change,
              repeat(2, (i) => line(`M665 ${centre + (i ? old : -old)}h38m207 0h38`, "#bc4b4a", 7)),
            )
          : "") +
        opacity(
          rays,
          repeat(
            2,
            (i) =>
              line(`M150 488L808 ${centre + (i ? extent : -extent)}`, "#db4b42", 6) +
              circle(808, centre + (i ? extent : -extent), 9, "#db4b42"),
          ),
        ) +
        beam +
        line("M133 842L94 701L132 512", plum, 42) +
        line("M133 842L94 701L132 512", coral, 26) +
        circle(94, 701, 24, gold, plum, 7) +
        rect(48, 806, 182, 42, 17, coral, plum, 6) +
        circle(150, 488, 109 + 27 * glow, "url(#glow)") +
        circle(150, 488, 38, "#fff9cd") +
        path("M49 456L153 408V568L49 522Z", coral, plum, 6) +
        line("M149 413V561", gold, 12) +
        line(`M${x} 575V823`, "#9f80d1", 12) +
        rect(x - 77, 817, 154, 30, 15, "#b99bff", plum, 5) +
        group(toy(dinosaur), x, centre) +
        (directionCue ? opacity(directionCue, arrow(x + 58, 319, x - 120, 319, white, 11)) : "") +
        (choice
          ? choice.map((opt, i) => pill(opt, 291 + 432 * i, 969, 408, "#e2d4ff", 44)).join("")
          : label("Lamp", 138, 952, 190, 43, white) +
            label(dinosaur ? "Toy" : "Object", x, 952, 202, 43, mint) +
            label("Wall", 807, 952, 215, 43, gold))
      );
    },
  };
}

const navy = "#0b2430";
const muted = "#456271";
export function statistics(
  lesson: Lesson,
  index: number,
  cues: Cue[],
  length: number,
): MotionShot | undefined {
  const { scenes } = lesson;
  const current = shape(scenes[index].visual);
  if (current && current.kind !== "numberline") return;
  const points = scenes
    .slice(0, index + 1)
    .map((s) => shape(s.visual))
    .findLast((s) => s?.kind === "numberline")?.points;
  if (!points) return;
  const [a, b, c] = points,
    sum = a + b + c,
    average = sum / 3;
  const text = scenes[index].narration;
  const topic = scenes.map((s) => s.narration).join(" ");
  if (!/\b(?:mean|median)\b/i.test(topic) || /(\?|guess|predict)/i.test(text)) return;
  const median = /\bmedian\b/i.test(text),
    mean = /\bmean\b/i.test(text);
  const divide = /\bdivid\w*/i.test(text),
    add = /\b(?:sum|add|plus|total)\b/i.test(text);
  if (!median && !mean && !divide && !add && current?.kind !== "numberline") return;
  const both = median && mean;
  const prior = scenes
    .slice(0, index)
    .map((s) => s.narration)
    .join(" ");
  const seenMedian = /\bmedian\b/i.test(prior);
  const x = (n: number) => 135 + (746 * (n - a)) / (c - a);
  // The stem, value and two markers each need legible space. For a
  // near-coincident pair use the general annotated plot instead.
  if (Math.min(x(b) - x(a), x(c) - x(b)) < 67 || Math.abs(x(b) - x(average)) < 85) return;
  const at = clock(cues, length);
  const middle = at(/\bmiddle|median\b/i);
  const total = at(/\b(?:total|makes?|equals?|gives?)\b/i, 0.68);
  const answer = at(/mean (?:is|of)|equals?|gives?/i, 0.7);
  const focus = at(/far|outlier|pulled/i, 0.25);
  const result = Number.isInteger(average) ? String(average) : sum + " / 3";
  const heading =
    !index && !median && !mean && /median/i.test(topic)
      ? "Where’s the middle?"
      : both
        ? "Position and size"
        : scenes[index].heading;
  return {
    kind: "statistics",
    background: navy,
    heading,
    draw(frame) {
      const mark = seenMedian ? 1 : median ? progress(frame, middle, 16) : 0;
      const showMean = divide
        ? progress(frame, answer, 16)
        : mean && (both || !add)
          ? progress(frame, both ? 0 : answer, 17)
          : 0;
      const highlight =
        both && c - b > 2 * (b - a)
          ? progress(frame, focus, 22) * (1 - progress(frame, at(/position|median/i, 0.85), 20))
          : 0;
      // Stagger observations vertically when data are close. Their stems
      // always touch a proportional axis, including tightly packed endpoints.
      const numberNodes = points
        .map((n, i) => {
          const close = i === 1 && (x(b) - x(a) < 155 || x(c) - x(b) < 155);
          const y = close ? 174 : 343;
          const countStart = divide
            ? at(/three numbers|because|count/i, 0.33)
            : add
              ? at(/plus|sum|adding/i, 0.25)
              : 0;
          const counting = !both && !median && (!mean || add || divide);
          const count = counting
            ? progress(frame, countStart + i * 10, 8) * (1 - progress(frame, countStart + 31, 10))
            : 0;
          const emphasize = Math.max(count, i === 1 ? mark : i === 2 ? highlight : 0);
          const color = i === 1 && mark ? mint : i === 2 && highlight ? gold : white;
          return (
            line(`M${x(n)} 494V${y}`, color, 6) +
            circle(x(n), 494, 16, color, navy, 4) +
            opacity(emphasize, circle(x(n), y, 78 + emphasize * 5, "none", color, 5)) +
            circle(x(n), y, 63, color) +
            label(String(n), x(n), y, 103, 67, navy)
          );
        })
        .join("");
      let explanation = "";
      if (add && !divide && !both) {
        explanation =
          label(points.join(" + "), 506, 782, 790, 104, white) +
          opacity(progress(frame, total, 15), label("= " + sum, 506, 930, 760, 106, gold));
      } else if (divide && !both) {
        explanation =
          label(sum + " ÷ 3", 506, 782, 800, 104, white) +
          opacity(showMean, label("= " + result, 506, 930, 760, 106, gold));
      } else if (both) {
        explanation =
          pill("Median", 286, 784, 350, mint, 49) +
          label(String(b), 286, 927, 320, 124, mint) +
          opacity(showMean, pill("Mean", 728, 784, 350, gold, 49) + label(result, 728, 927, 365, 124, gold));
      } else if (median) {
        explanation = opacity(
          mark,
          label("One on each side", 507, 815, 828, 74, mint) +
            opacity(
              progress(frame, at(/median is (?!the)/i, 0.67), 14),
              label("Median = " + b, 507, 950, 850, 88, white),
            ),
        );
      } else {
        explanation = label(points.join("   <   "), 507, 838, 831, 94, white);
      }
      return (
        rect(0, 0, 1080, 1080, 0, navy) +
        repeat(6, (i) => opacity(0.28, line(`M67 ${108 + i * 68}H948`, muted, 3))) +
        line("M74 494H947", white, 8) +
        repeat(Math.min(31, c - a + 1), (i) => (c - a <= 30 ? line(`M${x(a + i)} 496v24`, muted, 5) : "")) +
        opacity(mark, arrow(x(b), 635, x(b), 528, mint, 12)) +
        numberNodes +
        opacity(
          showMean,
          group(path("M0 0L-23 41H23Z", gold) + label(result, 0, 98, 158, 63, gold), x(average), 504),
        ) +
        explanation
      );
    },
  };
}
