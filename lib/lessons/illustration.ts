import { referenceLesson } from "./references";
import { pizzaProblem } from "./subtraction";
import type { Lesson, LessonScene } from "./types";

// Strip only presentation requests that these illustrations already meet.
// A second question or a new example must go through the regular writer.
export function illustratedRequest(prompt: string, duration: 30 | 60) {
  let key = prompt.toLowerCase().replace(/\s+/g, " ").trim();
  const spanish = /(?:[.?!,] ?| )(?:expl[ií]calo |responde |explain (?:it )?)?(?:en español|in spanish)[.!?]*$/;
  if (spanish.test(key)) {
    key = key.replace(spanish, "");
    if (/^(?:why|how) do (?:boats|ships) float[?]?$/.test(key)) key = "¿por qué flotan los barcos?";
    if (!/barcos?/.test(key)) return;
  }
  const topic = key.replace(/[?.!,]* (?:explain (?:it |this )?)?(?:(?:to|for) (?:an? )?(?:child|kids|children|(?:\d{1,2}|five|six|seven|eight|nine|ten|eleven|twelve)[ -]year[ -]old) ?)?(?:with (?:a )?(?:simple )?(?:picture|drawing|diagram))?[.!?]*$/, "");
  if (topic === prompt.toLowerCase()) return;
  const result = referenceLesson(topic, duration);
  if (result && /^(moon|glass|boat)\|/.test(result.scenes[0].visual)) return result;
}

export function moonCorrection(parent: Lesson, prompt: string, duration: 30 | 60) {
  if (!/\bmoon\b/i.test(parent.title + " " + parent.scenes.map(s => s.narration).join(" "))) return;
  if (!/\bmoon\b/i.test(prompt) || !/\bhorizon\b/i.test(prompt) ||
      !/\breflect(?:s|ed|ing)? (?:the )?(?:sunlight|sun[’']s light)\b/i.test(prompt) ||
      !/\b(?:correct|explain|fix|does not|doesn't)\b/i.test(prompt) ||
      /\b(?:eclipse|tides?|phases?|distance|Mars|Spanish)\b/i.test(prompt)) return;
  return referenceLesson("Why can I see the Moon during the day?", duration);
}

const coldGlass = /\b(?:cold|chilled|icy|ice|cool|condensation)\b/i;
const glass = /\b(?:glass|glasses|tumbler)\b/i;

export function scriptArt(lines: string[]): Pick<LessonScene, "heading" | "visual">[] | undefined {
  const text = lines.join(" ");
  const problem = pizzaProblem(text, true);
  if (problem) {
    return lines.map((line, i) => {
      const phase = lines.length === 1 ? "all" : /\bminus\b/i.test(line) ? "check" :
        /\bcount\b/i.test(line) && i ? "count" : /\b(?:eat|eats|ate|eaten|remove|take away)\b/i.test(line) ? "remove" :
        i ? "check" : "whole";
      const heading = { whole: "The whole pizza", remove: "Take away slices", count: "Count what’s left", check: "Check the answer", all: "How many are left?" }[phase];
      return { heading, visual: ["pizza", problem.total, problem.removed, phase].join("|") };
    });
  }
  if (glass.test(text) && coldGlass.test(text) && /\b(?:drops?|droplets?|condensation|vapo[u]?r)\b/i.test(text)) {
    return lines.map((line, i) => {
      if (!i && lines.length > 1) return { heading: "A cold glass", visual: "glass|en|cool" };
      if (/vapo[u]?r/i.test(line) && !/drops?|droplets?|liquid/i.test(line))
        return { heading: "Water in the air", visual: "glass|en|surface" };
      return { heading: "Drops on the outside", visual: "glass|en|drops" };
    });
  }
}

// A request for a drawing must never pass through the narration rewriter.
// Reject unsupported drawings before a new idea is charged.
export function drawingChange(parent: Lesson, prompt: string, target: number | null): Lesson | "unsupported" | "same" | undefined {
  const text = prompt.toLowerCase();
  const preserve = /\b(?:(?:without|do not|don't|don’t|never) (?:change|edit|rewrite|touch|chang(?:e|ing)|editing|rewriting)|keep|preserve|leave) (?:the |my )?(?:original )?(?:script|narration|audio|words|wording|voice[ -]?over)\b/.test(text);
  const picture = preserve || /\b(?:background|colou?r|artwork|graphic|footage|icon|font)\b/.test(text) || /\b(?:draw|illustrate|animate|zoom|depict|sketch|visuali[sz]e|diagram|drawing|illustration|image|picture|visuals?|animation|close[- ]?up)\b/.test(text);
  if (!picture && !/\bshow\b(?! (?:why|how|that|me how))/.test(text)) return;
  const instruction = text.replace(/\b(?:without (?:changing|rewriting|editing)|(?:do not|don't|don’t|never) (?:change|edit|rewrite|touch)|keep|preserve|leave) (?:the |my )?(?:script|narration|words|wording|voiceover)(?: as is| untouched| unchanged)?/g, "");
  if (!preserve && /\b(?:rewrite|explain|correct|mention|say|narration|script|wording|reword|shorten|simplify|translate)\b/.test(instruction)) return;
  if ((instruction.match(/\b(?:scene|part|step)\b/g) ?? []).length > 1 || /\b(?:scene|part|step) \d+\s*(?:and|,|&|-)\s*\d+/.test(instruction)) return "unsupported";
  if (/\b(?:instead of|not|no|replace|remove|delete|erase|scenes \d|without|background|font|icon|colou?r)\b/.test(instruction)) return "unsupported";
  const content = parent.title + " " + parent.scenes.map(s => s.narration).join(" ");
  let visual: string | undefined;
  let subject: RegExp | undefined;
  if (glass.test(content) && coldGlass.test(content) && /\b(?:droplets?|drops?|condensation|cold glass)\b/.test(text)) {
    visual = "glass|en|close";
    subject = /drops?|droplets?|liquid/i;
  } else if (/\bmoon\b/i.test(content) && /\bmoon\b/.test(text) && /\b(?:sun|light|sunlight|horizon|earth)\b/.test(text)) {
    visual = /horizon/.test(text) ? "moon|en|horizon" : "moon|en|light";
    subject = /sunlight|reflect|horizon/i;
  } else if (/\b(?:boat|ship|barco)\b/i.test(content) && /\b(?:buoyancy|forces?|arrows?|empuje)\b/.test(text)) {
    visual = /\bbarco\b/i.test(content) ? "boat|es|balance" : "boat|en|balance";
    subject = /weight|peso|empuje|buoyancy/i;
  }
  if (!subject || !visual) return "unsupported";
  const index = target ?? parent.scenes.findLastIndex(scene => subject.test(scene.narration));
  if (index < 0) return "unsupported";
  if (parent.scenes[index].visual === visual) return "same";
  return { ...parent, scenes: parent.scenes.map((scene, i) => i === index ? { ...scene, visual } : scene) };
}
