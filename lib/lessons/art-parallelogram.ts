import { arrow, circle, cyan, gold, group, ink, label, line, path, pill, repeat, white } from "./art-tools";
import { parallelogram } from "./references/parallelogram";
import type { LessonScene } from "./types";

// One unit is 100 pixels. Both pieces keep their orientation, and the
// triangle's hypotenuse moves exactly one base length onto the other slope.
function pieces(moved: boolean, mark = true) {
  const tick = mark ? line("M82 138l36 24", white, 16) + line("M82 138l36 24", ink, 8) : "";
  const triangle = path("M0 300L200 0V300Z", gold, ink, 7) + tick;
  return path("M200 0H800L600 300H200Z", cyan, ink, 7) +
    (moved ? group(triangle, 600) : triangle + group(tick, 600));
}

function span(width: number, text: string) {
  return line(`M0 -14V14M0 0H${width}m0 -14V14`, white, 6) +
    label(text, width / 2, 65, width + 50, 48);
}

const shape = path("M0 300L200 0H800L600 300Z", cyan, ink, 7);

export function parallelogramDiagram(scene: LessonScene, index: number) {
  // The measurements belong only to these prepared scenes. An edited
  // example must never silently inherit the original geometry.
  const entry = parallelogram.scenes[index];
  if (!entry) return;
  const [heading, short, long, visual] = entry;
  if (scene.heading !== heading || scene.visual !== visual ||
      (scene.narration !== short && scene.narration !== long)) return;

  switch (index) {
    case 0:
      return [
        group(shape, 140, 370),
        group(span(600, "6 units"), 140, 723),
        line("M140 287V644", white, 4) + arrow(140, 287, 340, 287, gold) +
          label("2 units right", 275, 203, 430, 52, gold),
      ];
    case 1:
      return [
        group(shape, 140, 370) + label("Upper left", 340, 205, 480, 55, gold) +
          arrow(340, 263, 340, 354, gold),
        group(pieces(false), 140, 370) + line("M340 630H380V670", ink, 6) +
          circle(340, 670, 14, white, ink, 5) + group(span(200, "2 units"), 140, 723),
        label("3 units", 483, 502, 245, 54, ink) + label("90°", 449, 635, 110, 40, ink),
      ];
    case 2:
      return [
        group(pieces(false), 140, 138),
        arrow(260, 516, 860, 516, gold, 13) + label("Slide 6 units", 570, 285, 412, 50, ink),
        group(pieces(true), 140, 595) + label("Rectangle", 640, 972, 530, 55),
      ];
    case 3:
      return [
        group(pieces(true, false), 40, 370) + group(span(600, "6 units"), 240, 723),
        line("M240 470H840M240 570H840" + repeat(5, i => `M${340 + i * 100} 370v300`), ink, 3) +
          line("M161 370h32m-16 0v300m-16 0h32", white, 6) + label("3", 112, 520, 74, 54) +
          label("Base × height", 540, 225, 850, 70),
        pill("6 × 3 = 18 square units", 540, 922, 823, gold, 55),
      ];
    case 4:
      // At 66 pixels per unit the entire 7-unit shift and 6-unit base fit.
      return [
        path("M111 628L573 430H969L507 628Z", cyan, ink, 7) +
          group(span(396, "6 units"), 111, 681) + arrow(111, 324, 573, 324, gold) +
          label("7 units right", 342, 231, 510, 55, gold),
        line("M507 628H969", white, 5) +
          line("M573 430V628h32v-32h-32M969 430V628h-32v-32h32", gold, 7) +
          circle(507, 628, 12, cyan, ink, 4) + label("3 units", 826, 568, 194, 45),
        pill("Base × perpendicular height", 540, 901, 922, gold, 50),
      ];
  }
}
