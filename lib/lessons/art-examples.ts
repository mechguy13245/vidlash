import type { LessonScene } from "./types";
import {
  arrow,
  circle,
  cyan,
  gold,
  group,
  ink,
  label,
  line,
  mint,
  outline,
  path,
  rect,
  repeat,
  white,
} from "./art-tools";

function paper(x: number, y: number, lines: number) {
  return group(
    rect(0, 0, 260, 332, 13, white) +
      repeat(lines, (i) => line(`M34 ${45 + i * 34}h${i % 3 === 1 ? 159 : 192}`, ink, 11)),
    x,
    y,
  );
}

function printPage(setup: boolean) {
  const type = repeat(4, (i) =>
    repeat(5, (j) =>
      group(
        rect(-42, -50, 84, 100, 9, "#426781", ink, 5) +
          '<g transform="scale(-1 1)">' +
          label(["TYPE ", "MAKES", "A    ", "PRINT"][i][4 - j], 0, 0, 76, 70, white) +
          "</g>",
        344 + j * 98,
        219 + i * 114,
      ),
    ),
  );
  const form = rect(254, 136, 572, 513, 19, outline, ink, 8) + type;
  if (setup)
    return [
      form,
      rect(277, 264, 526, 137, 13, "none", gold, 8) +
        label("One row of letters", 540, 796, 896, 65, gold, true),
      label("Reversed for printing", 540, 915, 892, 51, white, true),
    ];
  const press = group(form, 195, 7, 0.64) + label("One setup", 540, 471, 750, 54, gold);
  return [press, ...[130, 410, 690].map((x) => arrow(540, 522, x + 130, 608, cyan, 9) + paper(x, 644, 8))];
}

function pageByHand() {
  return [
    paper(152, 335, 8) + label("Original", 282, 221, 379, 56, gold),
    arrow(459, 502, 620, 502, cyan, 13) + paper(665, 335, 4) + label("Copy", 795, 221, 361, 56, gold),
    group(path("M0 0L38 -19H271V19H38Z", gold, ink, 6) + circle(5, 0, 7, ink), 761, 515, 1, -49) +
      label("Write each line again", 540, 844, 888, 63, white, true),
  ];
}

function mapView(aligned: boolean) {
  // A stationary landmark above the map. The starting sheet is rotated
  // around the viewer's location, never around the tower symbol.
  const tower =
    rect(459, 116, 162, 90, 19, cyan) +
    path("M437 116L540 56L643 116Z", gold) +
    line("M489 203L471 285M591 203L609 285M489 209L605 277M591 209L475 277", white, 10);
  const streets =
    rect(-260, -260, 520, 520, 24, white, ink, 10) +
    path("M-255 58Q-123 22 -31 86T255 148V220Q125 224 -40 154T-255 118Z", cyan) +
    line("M-140 -252V252 M165 -252V252 M-250 -94H250 M-250 32H250", "#97aaba", 17) +
    rect(-81, -227, 136, 81, 15, "#89c8a1") +
    line("M0 0V-188", ink, 12) +
    circle(0, -188, 22, gold, ink, 8) +
    circle(0, 0, 25, ink) +
    circle(0, 0, 11, cyan);
  const sheet = group(streets, 540, 622, 1, aligned ? 0 : 90);
  return [
    tower + sheet,
    aligned ? arrow(540, 396, 540, 292, gold, 11) : line("M540 595V301", gold, 7),
    label(aligned ? "In line with the tower" : "Turn the paper", 540, 980, 874, 58, gold, true),
  ];
}

function handle() {
  const gap = "M661 358C897 245 910 621 661 631Z";
  return [
    line("M626 311C982 128 1043 723 623 696", white, 77) +
      path("M180 243H661V688Q661 817 420 817T180 688Z", white) +
      '<ellipse cx="420" cy="246" rx="240" ry="72" fill="#315975" stroke="#fff5dd" stroke-width="25"/>',
    path(gap, gold, ink, 6) + line("M752 516V862", gold, 8),
    label("Space inside the handle", 540, 933, 920, 62, gold, true),
  ];
}

function coast(detached: boolean) {
  const water =
    rect(97, 94, 886, 784, 56, "#246994") +
    repeat(8, (j) =>
      line(`M151 ${168 + j * 89}q30 22 60 0t60 0 M819 ${162 + j * 93}q30 22 60 0t60 0`, cyan, 7),
    );
  const mainland = path("M98 783L191 749L321 685L420 706L578 700L787 759L982 723V875H98Z", mint);
  const land = path(
    "M441 551L372 467L338 357L380 251L504 200L637 213L699 277L733 415L638 533L538 571Z",
    mint,
  );
  return [
    water + mainland + land + (detached ? "" : rect(476, 495, 100, 238, 18, mint)),
    circle(526, 629, 82, "none", gold, 10),
    label(detached ? "Water all around" : "Connected to land", 540, 969, 902, 65, gold, true),
  ];
}

/** Upgrade generic labels only where the spoken example establishes a
 * concrete subject. Never replace quiz choices or numeric comparisons. */
export function concreteExample(scene: LessonScene) {
  if (!/^(?:flow|core|compare)\|/.test(scene.visual) || /[?]/.test(scene.narration)) return;
  const text = scene.narration;
  if (/\b(?:map|paper)\b/i.test(text) && /\bwater tower\b/i.test(text) && /\bstraight ahead\b/i.test(text))
    return mapView(false);
  if (
    /\b(?:turn|rotate)\b/i.test(text) &&
    /\bmap\b/i.test(text) &&
    /\b(?:point|line)\w*\b/i.test(text) &&
    /\btower\b/i.test(text)
  )
    return mapView(true);
  if (/\bscribe\b/i.test(text) && /\b(?:copied|copy|copies)\b/i.test(text) && /\bhand\b/i.test(text))
    return pageByHand();
  if (/\b(?:movable|metal) type\b/i.test(text) && /\bletters\b/i.test(text)) return printPage(true);
  if (
    /\b(?:inked|ink)\b/i.test(text) &&
    /\b(?:press|pressed)\b/i.test(text) &&
    /\b(?:cop(?:y|ies)|sheet)\b/i.test(text)
  )
    return printPage(false);
  if (/\bmug\b/i.test(text) && /\bhandle\b/i.test(text) && /\b(?:negative space|gap)\b/i.test(text))
    return handle();
  if (
    /\bpeninsula\b/i.test(text) &&
    /\b(?:connected|joined|joins)\b/i.test(text) &&
    /\bmainland\b/i.test(text) &&
    !/\bisland\b/i.test(text)
  )
    return coast(false);
  if (/\bisland\b/i.test(text) && /\b(?:surrounds?|all around|every side|missing link)\b/i.test(text))
    return coast(true);
}
