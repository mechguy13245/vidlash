import { amount, cardinal, value } from "./subtraction";
import type { Lesson } from "./types";

const unit = "(?:cm|mm|km|kg|mg|ml|mph|km/h|grams?|kilograms?|kilos?|liters?|litres?|meters?|metres?|centimeters?|kilometers?|feet|seconds?|minutes?|hours?|percent|newtons?|grados|kilos|kilogramos)";
const measurement = new RegExp("(?<![\\w-])(\\d+(?:\\.\\d+)?|" + cardinal.join("|") + "|twenty|thirty|forty|fifty|hundred|thousand|diez)\\s*(" + unit + "\\b|%)", "gi");

function quantities(text: string) {
  return new Set(Array.from(text.toLowerCase().matchAll(measurement), ([, n, units]) =>
    (value(n) < 0 ? n : value(n)) + " " + units.replace(/s$/, "").replace("percent", "%")));
}

// Only infer a single subtraction for an unambiguous count question.
// An extension exercise is inappropriate when the learner asked for one result.
function countProblem(prompt: string) {
  if (!/\bhow many\b.*\b(left|remain|remaining)\b/i.test(prompt)) return;
  const text = prompt.toLowerCase();
  const numbers = [...text.matchAll(new RegExp("\\b" + amount + "\\b", "g"))];
  if (numbers.length !== 2 || /[+*/%=]|\d[,.]\d|\b(each|every|more|per|half|back|add|buy|gets|another|not|never|don't|didn't)\b/.test(text)) return;
  const [first, second] = numbers;
  if (!/\b(?:ate|eats?|takes?|took|gave|gives?|lost|remove[sd]?|sold|subtract)\b/.test(text.slice(first.index, second.index))) return;
  const start = value(first[0]), removed = value(second[0]);
  if (start < removed || start >= cardinal.length) return;
  const noun = text.slice(first.index! + first[0].length).match(/^ ([a-z]+)\b/)?.[1];
  const other = text.slice(second.index! + second[0].length).match(/^ ([a-z]+)\b/)?.[1];
  if (other && !/^(of|and|how|for|from)$/.test(other) && noun?.replace(/s$/, "") !== other.replace(/s$/, "")) return;
  return { start, removed, left: start - removed };
}

export function consistencyIssue(prompt: string, text: string, lesson?: Lesson) {
  const labels = lesson ? [lesson.title, ...lesson.scenes.flatMap(s => [s.heading, s.visual.split("|").slice(1).join(" ")])].join(" ") : "";
  const all = text + " " + labels;
  const given = quantities(prompt);
  const conversion = /\b(?:convert|how many|equivalent|conversion)\b/i.test(prompt) &&
    (prompt.match(new RegExp("\\b" + unit + "\\b", "gi"))?.length ?? 0) >= 2;
  if (!conversion && [...quantities(all)].some(q => !given.has(q)))
    return "Remove unsupported measurements. Only use quantities supplied in the question.";
  if (/\b(?:moon (?:is|stays|remains) (?:always )?(?:up|visible|in the sky) all day|sun turns on every morning|moon (?:makes|produces) its own light)\b/i.test(all))
    return "Correct the Moon explanation. Check reflected sunlight, rise and set times and visibility.";
  if (/\b(?:buoyancy|upward force|weight|gravity|empuje|peso|gravedad)\s*(?:is|of|=|:|de|es|weighs)?\s*(?:\d+|ten|diez)\s*(?:kg|kilos?|kilograms?|kilogramos?)\b/i.test(all))
    return "Use force units for weight and buoyancy. Kilograms measure mass.";
  const problem = countProblem(prompt);
  if (!problem) return;
  const { start, removed, left } = problem;
  const allowed = new Set([start, removed, left]);
  const numbers = [...all.toLowerCase().matchAll(new RegExp("\\b" + amount + "\\b", "g"))].map(m => value(m[0]));
  const words = text.toLowerCase().match(new RegExp("\\b" + amount + "\\b", "g"))?.map(value) ?? [];
  const equation = new RegExp("\\b(" + amount + ")\\s*(?:minus|[-−])\\s*(" + amount + ")\\s*(?:equals?|is|=)\\s*(" + amount + ")\\b", "g");
  const conclusion = new RegExp("\\b(" + amount + ") (?:[a-z]+ )?(?:(?:are|is) )?(?:left|remain)\\b", "g");
  const wrongEquation = [...all.toLowerCase().matchAll(equation)].some(([,a,b,c]) =>
    value(a) !== start || value(b) !== removed || value(c) !== left);
  const wrongAnswer = [...all.toLowerCase().matchAll(conclusion)].some(([,n]) => value(n) !== left);
  if (wrongEquation || wrongAnswer || numbers.some(n => !allowed.has(n)) || words.at(-1) !== left ||
      !words.includes(start) || !words.includes(removed) ||
      /\b(?:put|give|bring|add)\b[^.?!]{0,35}\bback\b|\b(?:plus|add|another|extra|more arrive)\b|\+/.test(all.toLowerCase()))
    return "Use only the requested subtraction. Start with " + start + ", take away " + removed + " and finish with " + left + ".";
}
