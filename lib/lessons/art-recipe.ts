import { arrow, circle, coral, cyan, gold, group, ink, label, line, mint, outline, path, pill, rect, repeat, white } from "./art-tools";
import type { LessonScene } from "./types";

type Unit = "cups" | "people";
type Recipe = { cups: number; people: number; target?: number };
type Product = { unit: Unit; start: number; multiplier: number; total: number };
const words = "zero one two three four five six seven eight nine ten eleven twelve".split(" ");
const quantities = new RegExp("\\b(?:" + words.join("|") + ")\\b", "g");

// A count must be small enough for each individual icon to be visible.
// Skip ranges, fractions, alternatives and qualified or negated quantities.
function normalize(raw: string) {
  const text = raw.toLowerCase().trim().replace(/\s+/g, " ")
    .replace(/\s*([×*=])\s*/g, " $1 ").replace(/\btwice\b/g, "2 times")
    .replace(quantities, word => String(words.indexOf(word)));
  if (/[-–—−/⁄%+¼-¾⅐-⅞]|\d[.,]\d|n['’]t\b/.test(text)) return;
  if (/\b(?:no|not|never|except|or|but|without|instead|incorrect|wrong|false|about|roughly|around|approximately|almost|nearly|under|over|less|more|each|extra|another|between|plus|minus)\b/.test(text)) return;
  if (/\b(?:half|halves|quarter\w*|dozen|hundred|thousand|\w+teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b/.test(text)) return;
  if (text.match(/\d+/g)?.some(value => !/^(?:[1-9]|1[0-2])$/.test(value))) return;
  return text.replace(/\b(?:people|persons?|guests?|diners?)\b/g, "people").replace(/\bcup\b/g, "cups");
}

function pair(text: string): Recipe | undefined {
  if (text.match(/\d+/g)?.length !== 2 || text.match(/\b(cups|people)\b/g)?.length !== 2) return;
  const forward = /\b(\d+) people (?:needs?|requires?|uses?|takes?|calls? for) (?:exactly )?(\d+) cups\b/.exec(text);
  if (forward) return { people: Number(forward[1]), cups: Number(forward[2]) };
  const reverse = /\b(\d+) cups(?: of [a-z]+)? (?:feeds?|serves?|for|per) (\d+) people\b/.exec(text);
  if (reverse) return { people: Number(reverse[2]), cups: Number(reverse[1]) };
}

function product(text: string): Product | undefined {
  // Recognize both "A cups times B equals C cups" and "C people is
  // B times as many as A people". Require every quantity to agree.
  const direct = /\b(\d+) (cups|people)(?: of [a-z]+)? (times|×|x|\*|by|multiplied by) (\d+),? (?:equals?|is|are|=|makes?|gives?|yields?|to get) (?:you |us )?(\d+) (cups|people)\b/.exec(text);
  const reverse = /\b(\d+) (cups|people) (?:is|are|equals?) (\d+) times (?:the number of |as many as )?(\d+) (cups|people)\b/.exec(text);
  const match = direct ?? reverse;
  if (!match || (direct && reverse)) return;
  const before = text.slice(0, match.index), after = text.slice(match.index + match[0].length);
  if (direct?.[3] === "by" && !/\bmultiply(?:ing)? $/.test(before)) return;
  const start = Number(direct ? direct[1] : match[4]);
  const multiplier = Number(direct ? direct[4] : match[3]);
  const total = Number(direct ? direct[5] : match[1]);
  const unit = match[2] as Unit;
  if (unit !== match.at(-1) || start * multiplier !== total) return;
  const ingredients = new Set(Array.from(text.matchAll(/\bcups of ([a-z]+)\b/g), item => item[1]));
  if (ingredients.size > 1) return;
  // Permit one repeated starting quantity and one repeated multiplier.
  const prefix = before.replace(new RegExp("\\b" + start + " " + unit + "\\b"), "");
  const suffix = after.replace(new RegExp("\\bmultiply [a-z ]+ by " + multiplier + "\\b"), "");
  if (/\d|\b(?:cups|people|plus|minus|divide)\b/.test(prefix + " " + suffix)) return;
  return { unit, start, multiplier, total };
}

function data(scene: LessonScene) {
  if (scene.visual || scene.narration.includes("?")) return;
  const text = normalize(scene.narration);
  if (!text) return;
  const explicit = product(text) ?? pair(text);
  if (explicit) return explicit;
  // An introductory heading can establish a recipe. A target group is a
  // question, never an inferred ingredient count.
  const heading = normalize(scene.heading);
  const original = heading && /\brecipe\b/.test(heading) ? pair(heading) : undefined;
  const target = /\b(?:amount for|quantity for|recipe for|to serve) (\d+) people\b/.exec(text);
  if (original && target && !/\d|\b(?:people|cups)\b/.test(text.replace(target[0], ""))) {
    return { ...original, target: Number(target[1]) };
  }
}

function cup() {
  return line("M24 -18H42Q62 9 28 20", white, 9) +
    path("M-47 -36H34L29 35Q26 45 16 45H-20Q-33 45 -34 34L-38 -20Z", white, ink, 4) +
    path("M-32 -13Q-19 -6 -6 -13T27 -13L22 34H-25Z", cyan) +
    line("M-26 -20H-6M-24 1H-12M-22 21H-4", ink, 5);
}

function person(i: number) {
  const shirt = [gold, coral, mint][i % 3];
  const skin = ["#d78b58", "#ffcf99", "#a65f42", "#f5ab77"][i % 4];
  const hair = i % 2 ? "M-27 -21Q-26 -58 6 -49Q31 -46 25 -15L15 -32Q-7 -21 -27 -21Z"
    : "M-28 -12Q-40 -38 -24 -44Q-14 -57 0 -49Q28 -57 28 -17L14 -31Q5 -22 -15 -32Z";
  return path("M-42 48V38Q-40 7 -10 7H10Q40 7 42 38V48Z", shirt, ink, 4) +
    rect(-10, -7, 20, 25, 10, skin) + circle(0, -20, 27, skin, ink, 4) + path(hair, "#0b192b") +
    circle(-10, -16, 2.8, ink) + circle(10, -16, 2.8, ink);
}

function row(unit: Unit, quantity: number, y: number, groups = 1) {
  const name = quantity === 1 ? (unit === "cups" ? "cup" : "person") : unit;
  const size = quantity / groups;
  const gap = groups > 1 ? 15 : 0;
  const spacing = Math.min(165, (882 - gap * (groups - 1)) / quantity);
  const cell = size * spacing;
  const start = 540 - (groups * cell + gap * (groups - 1)) / 2;
  return label(quantity + " " + name, 540, y - 147, 800, 76, unit === "cups" ? cyan : gold) +
    repeat(groups, g => {
      const x = start + g * (cell + gap);
      const border = groups > 1 ? rect(x, y - 87, cell, 174, 22, ink, outline, 4) : "";
      return border + repeat(size, i => group(unit === "cups" ? cup() : person(g * size + i),
        x + (i + .5) * spacing, y, spacing / 134));
    });
}

/** Only render quantities explicitly established by the current scene. */
export function recipeDiagram(scene: LessonScene) {
  const parsed = data(scene);
  if (!parsed) return;
  if ("unit" in parsed) {
    const { start, total, multiplier, unit } = parsed;
    return [
      row(unit, start, 266),
      pill(multiplier + (multiplier === 1 ? " group" : " equal groups"), 540, 452, 570, white, 56),
      row(unit, total, 755, multiplier),
      label(start + " × " + multiplier + " = " + total, 540, 951, 820, 91, mint),
    ];
  }
  const { people, cups, target } = parsed;
  const y = target ? 278 : 316;
  const layers = [
    row("people", people, y),
    arrow(540, y + 117, 540, y + 207, white, 12),
    row("cups", cups, y + 440),
  ];
  if (target) layers.push(pill(target + (target === 1 ? " person" : " people") + "  →  ? cups", 540, 950, 690, mint, 55));
  return layers;
}
