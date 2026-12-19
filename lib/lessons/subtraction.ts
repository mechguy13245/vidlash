import type { Lesson } from "./types";

export const cardinal = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
export const amount = "(?:\\d+|" + cardinal.join("|") + ")";
export const value = (s: string) => /^\d+$/.test(s) ? Number(s) : cardinal.indexOf(s);
const label = (n: number) => cardinal[n] + (n === 1 ? " slice" : " slices");
const sentence = (s: string) => s[0].toUpperCase() + s.slice(1);

export type Subtraction = { total: number; removed: number; left: number };

// Recognize one whole pizza and one removal. Reject extra quantities,
// operations and changes of units instead of guessing what to animate.
export function pizzaProblem(input: string, script = false): Subtraction | undefined {
  const text = input.toLowerCase().replace(/\s+/g, " ");
  if (!/\bpizza\b/.test(text) ||
      /\b(?:pizzas|another|each|per|every|half|quarter|third|fractions?|add|back|more|plus|extra|twice|share|instead|except|unless|never|not|don['’]t|didn['’]t|left over from)\b|[+*/%=−]|\d[,.]\d|-\d/.test(text)) return;
  const start = text.match(new RegExp("\\b(" + amount + ")[ -](?:equal |pizza )?(?:pieces|slices)\\b"));
  if (!start) return;
  const tail = text.slice(start.index! + start[0].length);
  const taking = tail.match(new RegExp("\\b(?:eat|eats|ate|eating|take|takes|took|remove|removes|removed|subtract|give|gave) (?:away )?(" + amount + ")\\b")) ??
    tail.match(new RegExp("\\b(" + amount + ") (?:slices? |pieces? )?(?:are |were |get |got )?(?:eaten|removed|taken away)\\b"));
  if (!taking) return;
  // A bare quantity is allowed at the end of a clause. If it has a
  // noun, the object removed has to be a slice of this pizza.
  if (!/^(?:\s*(?:[.?!,;:]|$)|\s+(?:slices?|pieces?|of (?:them|the (?:slices|pieces))|and|from|for|how|what)\b)/.test(tail.slice(taking.index! + taking[0].length))) return;
  if ((tail.match(/\b(?:eat|eats|ate|eating|eaten|take|takes|took|taken|remove|removes|removed|give|gave|given|sold|sell|lost|dropped)\b/g) ?? []).length !== 1) return;
  const total = value(start[1]), removed = value(taking[1]);
  if (total < 2 || total > 12 || removed > total) return;
  const left = total - removed;
  if (!script) {
    const quantities = text.match(new RegExp("\\b" + amount + "\\b", "g"));
    if (quantities?.length !== 2 || !/\b(left|remain|remains|remaining|subtract|subtraction|take away)\b/.test(text)) return;
    if (/\bhow many (?!slices?|pieces?|are\b|remain\b|left\b)/.test(text)) return;
    if (/\b(?:why|angles?|ratio|degrees?|percent|spanish|hindi|french|quiz|poem|story|multiply|divide|rest|remainder|except|also|bought|buy|gets?|ordered|double|put)\b/.test(text)) return;
  } else {
    // Never contradict a supplied answer or reinterpret a new calculation.
    const answer = new RegExp("\\b(" + amount + ") (?:slices?|pieces?) (?:are |is )?(?:left|remain)\\b", "g");
    const equations = new RegExp("\\b(" + amount + ") minus (" + amount + ") (?:is|equals) (" + amount + ")\\b", "g");
    for (const m of text.matchAll(answer)) if (value(m[1]) !== left) return;
    for (const m of text.matchAll(equations))
      if (value(m[1]) !== total || value(m[2]) !== removed || value(m[3]) !== left) return;
    if (!answer.test(text) && !equations.test(text)) return;
  }
  return { total, removed, left };
}

export function subtractionLesson({ total, removed, left }: Subtraction, duration: number): Lesson {
  const extended = duration === 60;
  const visual = (phase: string) => ["pizza", total, removed, phase].join("|");
  const count = Array.from({ length: left }, (_, i) => cardinal[i + 1]).join(", ");
  const result = sentence(label(left)) + (left === 1 ? " is" : " are") + " left.";
  return {
    title: "How many slices are left?",
    mode: "calculated",
    sources: [],
    scenes: [
      {
        heading: "Count the slices",
        narration: "Here’s a pizza cut into " + label(total) + ". " +
          (extended ? "Start at the top. Point to each slice as you go around the plate. Stop just before you reach the first slice again. " : "") +
          "Can you find them all?",
        visual: visual("whole"),
      },
      {
        heading: removed ? "Take away " + cardinal[removed] : "Nothing taken away",
        narration: (removed ? "Now take away " + label(removed) + ". " : "This time, nobody eats a slice. ") +
          (extended ? "Subtracting means taking something away from the group you started with. The rest of the pizza stays right where it was. " : "") +
          "How many slices stay on the plate?",
        visual: visual("remove"),
      },
      {
        heading: left ? "What’s still on the plate?" : "An empty plate",
        narration: (left ? "Count only the slices you can still see. " + sentence(count) + "." :
          "Look all the way around the plate. There’s nothing left to count. That means zero.") +
          (extended && left ? " Each number belongs to a different slice. The last number you say tells you how many are left." : ""),
        visual: visual("count"),
      },
      {
        heading: "Check the answer",
        narration: sentence(cardinal[total]) + " minus " + cardinal[removed] + " is " + cardinal[left] + ". " +
          (extended ? "Here’s a check. The " + label(removed) + " taken away and the " + label(left) + " still on the plate account for all " + label(total) + ". " : "") + result,
        visual: visual("check"),
      },
    ],
  };
}
