import { arrow, circle, escapeText, group, line, opacity, path, rect } from "./art-tools";
import type { Cue } from "./media-speech";
import { phoneSequence } from "./story-sample";
import type { Lesson } from "./types";

const ink = "#28203a", ivory = "#fff7e9", rust = "#b63935", green = "#126557", skin = "#d9855c";
const ease = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};
function text(value: string, x: number, y: number, size: number, fill = ink, center = false) {
  return `<text x="${x}" y="${y}" text-anchor="${center ? "middle" : "start"}" fill="${fill}" font-family="Avenir Next,DejaVu Sans,sans-serif" font-size="${size}" font-weight="700">${escapeText(value)}</text>`;
}

function room() {
  return rect(0, 0, 1080, 1396, 0, "#edac80") +
    rect(58, 68, 665, 938, 310, "#fbd99d", ink, 12) +
    circle(365, 354, 166, "#fff4c4") +
    path("M64 643L294 491L450 615L717 427V990H64Z", "#d96c4f") +
    line("M64 620H718 M391 72V993", ink, 13) +
    rect(0, 920, 1080, 476, 0, "#734251") +
    path("M0 1100L1080 940V1396H0Z", "#573347") +
    path("M856 921Q901 637 1080 483Q1100 764 856 921 M884 858Q715 650 813 518Q933 617 884 858", green) +
    rect(797, 840, 220, 180, 32, "#d66042", ink, 9);
}

// The same phone, draft and message are kept in the same coordinate system
// when cutting from the reaction back to the decision.
function phone(draft: string, sent: number, emphasis: number, calm: boolean) {
  const color = calm ? green : rust;
  return rect(128, 80, 824, 1490, 106, "#492f42", ink, 14) +
    rect(149, 99, 782, 1440, 86, ivory, ink, 9) +
    rect(431, 125, 218, 38, 20, ink) +
    circle(268, 257, 54, green) + text("J", 268, 275, 50, ivory, true) +
    text("Jon", 350, 276, 55) + line("M163 360H916", "#e5dacf", 6) +
    rect(191, 429, 695, 180, 56, "#f0dfcd") +
    path("M241 574Q223 610 170 617Q207 590 194 530Z", "#f0dfcd") +
    text("Your work is sloppy.", 232, 535, 51) +
    line("M364 557h" + (127 * emphasis), rust, 9) +
    opacity(sent, group(rect(214, 682, 674, 178, 55, green) + text("Which part needs work?", 551, 786, 43, ivory, true),
      0, 296 * (1 - sent))) +
    rect(188, 996, 704, 151, 74, "#ffffff", color, 5) +
    text(sent ? "" : draft, 226, 1086, 37, color) +
    circle(806, 1072, 56, color) + arrow(806, 1098, 806, 1043, ivory, 9) +
    Array.from({length: 8}, (_, i) => rect(181 + i * 91, 1211, 78, 110, 15, "#eadccd")).join("");
}

function maya(t: number, thought: number) {
  const blink = Math.max(0, 1 - Math.abs(t - .35) * 24);
  const head = circle(508, 653, 341, ink) + circle(264, 385, 146, ink) +
    path("M298 570Q277 376 520 378Q790 363 805 666Q831 903 610 945L587 1087L387 1022L421 869Z", skin, ink, 11) +
    path("M243 663Q247 292 548 342Q693 332 764 486Q613 473 511 418Q464 567 243 663", ink) +
    circle(311, 729, 73, skin, ink, 11) + circle(302, 794, 39, "none", "#ffce5e", 15) +
    line("M536 676L561 749L528 754", "#9a493b", 10) +
    line("M395 592Q439 567 482 594 M619 592Q664 565 711 576", ink, 15) +
    [448, 666].map(x => group(circle(0, 0, 45, ivory) + circle(9, 16, 24, ink) + circle(15, 10, 7, ivory), x, 659)
      .replace("scale(1)", "scale(1 " + (1 - .96 * blink) + ")")).join("") +
    opacity(.35 + .45 * ease(t * 3), circle(397, 756, 40, "#e44c3e") + circle(718, 728, 40, "#e44c3e")) +
    line("M536 840Q578 803 625 833", ink, 12);
  return room() + path("M70 1396Q64 1002 383 943Q444 1064 606 975Q903 998 1008 1396Z", green, ink, 13) +
    group(head, 0, 9 * Math.sin(t * 4)) +
    group(rect(0, 0, 305, 572, 49, "#ef6847", ink, 13) + circle(63, 66, 32, ink) + circle(63, 66, 15, "#647f89"), 644, 963, 1, 12) +
    opacity(thought, group(rect(116, 58, 852, 245, 94, ivory, ink, 9) +
      text("He thinks I’m useless.", 542, 202, 59, rust, true) + circle(776, 325, 23, ivory) + circle(744, 366, 12, ivory), 0, -58 * (1 - thought)));
}

type Timing = { frames: number; words?: Cue[]; cues: Cue[] };
export function phoneStory(lesson: Lesson, voices: Timing[]) {
  if (lesson.template !== "story" || !phoneSequence(lesson.scenes)) return;
  const angry = "Do it yourself.", reply = "Which part needs work?";
  return voices.map(({ frames, words, cues }, index) => (frame: number) => {
    const t = frame / frames;
    const at = (word: RegExp, fallback: number) =>
      (words ?? cues).find(cue => word.test(cue.text))?.start ?? frames * fallback;
    const phase = index - voices.length;
    if (index === 1) return maya(t, 0);
    if (index === 2) return maya(.6 + .4 * t, ease((frame - at(/thought/i, .55)) / 12));
    if (phase === -3) return maya(.6, 1 - ease((t - .3) * 2));
    const intro = index === 0;
    const closing = phase === -1;
    const progress = intro ? ease((frame - at(/types|typing/i, .55)) / 25) :
      1 - ease((frame - at(/deletes/i, .74)) / 18);
    const send = closing ? ease((frame - at(/work/i, .34)) / 13) : 0;
    const draft = closing ? reply.slice(0, Math.ceil(reply.length * ease((frame - at(/asks/i, .14)) / 20))) :
      angry.slice(0, Math.round(angry.length * progress));
    const emphasis = phase === -2 ? ease(t * 3) * (1 - ease((t - .67) * 4)) : 0;
    const zoom = intro ? 1.23 - .23 * ease((t - .15) * 2) : 1 + .1 * emphasis;
    const device = group(phone(draft, send, emphasis, closing), 540 * (1 - zoom), 510 * (1 - zoom), zoom);
    const outro = closing ? ease((frame - at(/question|control/i, .63)) / 15) : 0;
    return room() + device + opacity(outro, group(
      rect(104, 955, 872, 363, 50, green) +
      text("Question the judgment.", 540, 1108, 55, ivory, true) +
      text("Choose your reply.", 540, 1208, 64, "#ffdb8b", true), 0, 160 * (1 - outro)));
  });
}
