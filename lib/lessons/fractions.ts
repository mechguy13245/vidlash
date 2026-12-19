import type { Lesson, LessonScene } from "./types";

type Fraction = { n: number; d: number };
const small =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  );
const tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const ordinals =
  "zeroth first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth".split(
    " ",
  );

function countWord(n: number): string {
  if (n >= 100) return small[Math.floor(n / 100)] + " hundred" + (n % 100 ? " " + countWord(n % 100) : "");
  return small[n] ?? tens[Math.floor(n / 10)] + (n % 10 ? "-" + small[n % 10] : "");
}

function unit(d: number, plural = false): string {
  if (d === 2) return plural ? "halves" : "half";
  const ordinal =
    d === 4
      ? "quarter"
      : d < 20
        ? ordinals[d]
        : d % 10
          ? tens[Math.floor(d / 10)] + "-" + ordinals[d % 10]
          : countWord(d).replace(/y$/, "ieth");
  return ordinal + (plural ? "s" : "");
}

function say({ n, d }: Fraction) {
  return countWord(n) + " " + unit(d, n !== 1);
}

const digits = ({ n, d }: Fraction) => n + "/" + d;
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
const counts = new Map([...small, "twenty"].map((word, n) => [word, n]));
const denominators = new Map([
  ["fourth", 4],
  ["fourths", 4],
]);
for (let d = 2; d <= 20; d++) {
  denominators.set(unit(d), d);
  denominators.set(unit(d, true), d);
}
const cardinal = "(?:\\d{1,2}|" + [...counts.keys()].join("|") + ")";
const fraction = new RegExp(
  "\\b(" +
    cardinal +
    "|a)(?:(?:\\s*/\\s*|\\s+over\\s+)(" +
    cardinal +
    ")|\\s+(" +
    [...denominators.keys()].join("|") +
    "))\\b",
  "g",
);

function readCount(token: string) {
  return token === "a" ? 1 : (counts.get(token) ?? Number(token));
}

// Match the entire request after extracting the two fractions. Unmatched
// quantities, sizes, operators or tasks belong to the general lesson writer.
function parse(prompt: string) {
  if (prompt.length > 1000 || prompt.includes("@")) return;
  const items: Fraction[] = [];
  let text = prompt
    .toLowerCase()
    .replace(/[¼½¾⅐-⅞]/g, (c) => " " + c.normalize("NFKC") + " ")
    .replace(/[⁄∕]/g, "/")
    .replace(/([a-z])[-‐‑](?=[a-z])/g, "$1 ")
    .replace(/\b(which|what)['’]s\b/g, "$1 is")
    .replace(/\bhalf\b/g, (word, position, source) =>
      /\b(?:1|a|one)\s+$/.test(source.slice(0, position)) ? word : "one half",
    )
    .replace(fraction, (_, numerator: string, denominator: string, named: string) => {
      const n = numerator === "a" && !named ? NaN : readCount(numerator);
      const d = named ? denominators.get(named)! : readCount(denominator);
      items.push({ n, d });
      return " @ ";
    });
  if (items.length !== 2 || items.some(({ n, d }) => !(n > 0 && n < d && d <= 20))) return;

  if (/@\s*(?:of|from)\s+(?:both|two)\b/.test(text)) return;
  const objects = new Set<string>();
  text = text.replace(
    /\b(?:(?:using|with|on|of|for|from|in)\s+)?(?:(?:a|an|the|two|both)\s+)?(?:(?:identical|equal sized?|same sized?|same|equal)\s+)?(pizza|chocolate bar|bar|cake|pie|whole|strip|rectangle)s?\b/g,
    (_, noun: string) => {
      objects.add(noun);
      return " ";
    },
  );
  if (objects.size > 1) return;

  const question = text
    .replace(/@\s*,\s*@/g, "@ or @")
    .replace(/[?!.:;,()]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(
      /\b(?:by (?:using|finding)|using|with)\s+(?:(?:a|the) )?(?:(?:least|lowest) )?common denominators?\b/g,
      "",
    )
    .replace(
      /\b(?:for (?:a beginner|beginners|kids|children)|step by step|in simple (?:terms|language|words)|please|(?:and )?explain(?: why| how)?$|explain why|and why|show (?:your|the) work)\b/g,
      "",
    )
    .replace(/\s+/g, " ")
    .trim()
    .replace(
      /^(?:can you |could you )?(?:show|teach|explain to|help) (?:me |us |a beginner |beginners |kids )?/,
      "",
    )
    .replace(/^(?:can you |could you )?(?:explain |demonstrate )?/, "")
    .replace(
      /^(?:how (?:to|do (?:i|we|you)|can (?:i|we|you)) )?(?:(?:tell|decide|determine|know|find|figure out|see) )?/,
      "",
    )
    .replace(/\b(?:greater|bigger|more)\b/g, "larger")
    .replace(/\b(?:less|lower)\b/g, "smaller")
    .replace(/\b(?:the )?fractions? /g, "")
    .replace(/\b(?:versus|vs|compared (?:to|with))\b/g, "vs");

  const intent =
    /^(?:compare|comparing|comparison of|larger|smaller) @ (?:and|with|to|vs|or) @$/.test(question) ||
    /^(?:which|what)(?: one)? (?:is|of these is) (?:the )?(?:larger|smaller)(?: of| between)? @ (?:or|and|vs) @$/.test(
      question,
    ) ||
    /^(?:(?:which|what)(?: one)? (?:of|between) |between )?@ (?:or|and|vs) @ (?:(?:which|what)(?: one)? )?is (?:the )?(?:larger|smaller)$/.test(
      question,
    ) ||
    /^(?:why )?(?:is )?@ (?:is )?(?:(?:larger|smaller) than|equal to|equivalent to|the same as) @$/.test(
      question,
    ) ||
    /^(?:why )?(?:are )?@ (?:and|vs) @ (?:are )?(?:equal|equivalent|the same)$/.test(question) ||
    /^(?:is )?@ (?:vs|>|<|=) @$/.test(question);
  if (!intent) return;
  return {
    left: items[0],
    right: items[1],
    smaller: question.includes("smaller"),
    object: [...objects][0] ?? "chocolate bar",
  };
}

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a;
}

// Beyond 60 divisions keep the original cuts on the bars. The equations
// and narration still use the least common denominator, at most 19 × 20.
export function fractionScale(left: number, right: number) {
  const common = (left / gcd(left, right)) * right;
  return { common, dense: common > 60 };
}

export function compareFractions(prompt: string, duration: 30 | 60): Lesson | undefined {
  const pair = parse(prompt);
  if (!pair) return;
  const { left, right, smaller, object } = pair;
  const { common, dense } = fractionScale(left.d, right.d);
  const convert = (f: Fraction): Fraction => ({ n: f.n * (common / f.d), d: common });
  const a = convert(left),
    b = convert(right);
  const equal = a.n === b.n;
  const [larger, lesser] = a.n > b.n ? [left, right] : [right, left];
  const [first, second] = smaller ? [lesser, larger] : [larger, lesser];
  const relation = smaller ? "smaller" : "larger";
  const piece = object === "pizza" || object === "cake" || object === "pie" ? "slice" : "piece";
  const pieces = (count: number) => piece + (count !== 1 ? "s" : "");
  const scene = (phase: string, heading: string, short: string, long: string): LessonScene => ({
    heading,
    narration: duration === 30 ? short : long,
    visual: ["fraction", left.n, left.d, right.n, right.d, phase].join("|"),
  });
  const start =
    object === "bar" || object === "chocolate bar"
      ? `Picture two identical ${object}s.`
      : `These bars represent identical ${object}s.`;
  const opening = scene(
    "whole",
    "Start with equal wholes",
    `${start} Compare ${say(left)} and ${say(right)}.`,
    `${start} You get ${say(left)} of one, and a friend gets ${say(right)} of the other. How do the shares compare?`,
  );

  const parts = dense
    ? scene(
        "parts",
        "Use " + common + " as the denominator",
        `The ${piece}s differ in size. Imagine ${countWord(common)} equal ${piece}s per ${object}.`,
        `The bars show the original cuts. To compare the shares, imagine ${countWord(common)} equal ${piece}s per ${object}. That's the smallest common denominator for ${countWord(left.d)} and ${countWord(right.d)}.`,
      )
    : left.d === right.d
      ? scene(
          "parts",
          "Same denominator",
          `Both ${object}s have ${countWord(common)} equal ${piece}s, so the ${piece}s already match.`,
          `The bottom number, or denominator, tells us how many equal ${piece}s make a whole. Both denominators are ${countWord(common)}, so each ${piece} is the same size.`,
        )
      : scene(
          "parts",
          `Use ${unit(common, true)}`,
          `${capital(countWord(left.d))} and ${countWord(right.d)} divide ${countWord(common)} evenly. Use ${unit(common, true)}.`,
          `The denominator tells us how many equal ${piece}s make a whole. The smallest number both ${countWord(left.d)} and ${countWord(right.d)} divide evenly is ${countWord(common)}. That's our common denominator.`,
        );

  function explain(original: Fraction, phase: "top" | "bottom") {
    const factor = common / original.d;
    const converted = convert(original);
    const named = say(original);
    const count = countWord(original.n);
    if (dense) {
      const by = countWord(factor);
      const multiply = `multiply both numbers by ${by}.`;
      const total = `${countWord(converted.n)} out of ${countWord(common)}.`;
      const why =
        phase === "top"
          ? `That's ${total} The amount stays the same because ${by} over ${by} equals one.`
          : `Each original ${piece} now counts as ${by} smaller ${piece}s. That's ${total}`;
      return scene(
        phase,
        digits(original) + " = " + digits(converted),
        `${capital(multiply)} That's ${total}`,
        `For the ${phase} fraction, ${multiply} ${why}`,
      );
    }
    if (factor === 1) {
      return scene(
        phase,
        digits(original) + " already fits",
        `On the ${phase} bar, count ${count} shaded ${pieces(original.n)} out of ${countWord(common)}.`,
        `Look at the ${phase} bar. For ${named}, count ${count} shaded ${pieces(original.n)} out of ${countWord(common)}. These ${piece}s are already the right size.`,
      );
    }
    return scene(
      phase,
      digits(original) + " = " + digits(converted),
      `Split each ${unit(original.d)} into ${countWord(factor)} equal ${piece}s. ${capital(named)} equals ${say(converted)}.`,
      `Divide each ${unit(original.d)} into ${countWord(factor)} equal ${piece}s. ${capital(count)} times ${countWord(factor)} is ${countWord(converted.n)}, so ${named} equals ${say(converted)}. ${phase === "top" ? "The amount stays the same." : "Now the cuts line up."}`,
    );
  }

  const result = equal
    ? `${capital(say(left))} equals ${say(right)}.`
    : `${capital(say(first))} is ${relation} than ${say(second)}.`;
  const countComparison =
    capital(countWord(convert(first).n)) +
    (smaller ? " is less than " : " is greater than ") +
    countWord(convert(second).n) +
    ".";
  const heading = digits(left) + (equal ? " = " : a.n > b.n ? " > " : " < ") + digits(right);
  function compare() {
    if (equal) {
      const tie = dense ? `Both counts are ${countWord(a.n)}.` : `Each share has ${countWord(a.n)} ${pieces(a.n)}.`;
      return scene(
        "compare",
        heading,
        `${tie} ${result}`,
        `The top numbers, called numerators, now match. Each share has ${countWord(a.n)} ${pieces(a.n)} of exactly the same size. ${result}`,
      );
    }
    const counts = `Compare the top numbers, or numerators. ${countComparison}`;
    if (dense) return scene("compare", heading, `Compare the new counts. ${result}`, `${counts} ${result}`);
    const counted =
      capital(say(convert(first))) + (smaller ? " is less than " : " exceeds ") + say(convert(second)) + ".";
    return scene(
      "compare",
      heading,
      `${left.d === right.d ? countComparison : counted} ${result}`,
      `${counts} ${left.d === right.d ? "Each shaded " + piece + " counts equally." : counted} ${result}`,
    );
  }

  const difference = Math.abs(a.n - b.n);
  const extra = `${countWord(difference)} extra ${pieces(difference)}`;
  const gap = `The gap is ${countWord(difference)} ${pieces(difference)} out of ${countWord(common)}.`;
  const application = equal
    ? scene(
        "difference",
        "An equal share",
        "Either choice gives you the same amount. Match the sizes, then count.",
        dense
          ? "Look at the bars. The shaded ends line up exactly, so either share gives you the same amount."
          : `If you shared these ${object}s with a friend, either portion would give you exactly the same amount. Match the ${piece} sizes first, then count.`,
      )
    : scene(
        "difference",
        "The difference is " + difference + "/" + common,
        dense ? gap : `Choose ${say(larger)} for ${extra}.`,
        dense
          ? `Subtract the smaller count from the larger one. ${gap} To compare shares, match the ${piece} sizes first, then count.`
          : `If you choose ${say(larger)}, you get ${extra} out of ${countWord(common)}. Next time, start with equal wholes, match the ${piece} sizes, then count.`,
      );
  return {
    mode: "calculated",
    title: "Comparing " + digits(left) + " and " + digits(right),
    sources: [],
    scenes: [opening, parts, explain(left, "top"), explain(right, "bottom"), compare(), application],
  };
}
