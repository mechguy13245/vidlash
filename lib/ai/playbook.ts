/**
 * The hook and retention playbook from docs/ai-script-storyboard-agent-research.md,
 * as data the prompts and the lint checks share.
 */
import type { Duration, Tone } from "@/lib/canvas/types";
import type { BEATS, SCENE_KINDS } from "./schemas";

export const PROMPT_VERSION = "v1";

/** Speaking rate per tone (words per second). Calibrate against real TTS output. */
export const WPS: Record<Tone, number> = { funny: 2.5, eli5: 2.4, fast: 3.0, story: 2.4 };

export type Budget = {
  scene_id: string;
  kind: (typeof SCENE_KINDS)[number];
  beat: (typeof BEATS)[number];
  seconds: number;
  words: number;
};

const ARCS: Record<Duration, [Budget["beat"], number][]> = {
  30: [
    ["hook", 3],
    ["setup", 6],
    ["intuition", 9],
    ["payoff", 8],
    ["outro", 4],
  ],
  60: [
    ["hook", 4],
    ["setup", 9],
    ["intuition", 14],
    ["mechanism", 14],
    ["payoff", 14],
    ["outro", 5],
  ],
};

/** Scene-by-scene seconds and word budgets: hook → setup → metaphor → mechanism → payoff → outro. */
export function sceneBudgets(duration: Duration, tone: Tone): Budget[] {
  const arc = ARCS[duration];
  return arc.map(([beat, seconds], i) => ({
    scene_id: `s${i + 1}`,
    kind: i === 0 ? "hook_talking" : i === arc.length - 1 ? "outro_talking" : "body_voiceover",
    beat,
    seconds,
    words: Math.round(seconds * WPS[tone]),
  }));
}

export const TONE_BIBLES: Record<Tone, string> = {
  funny:
    "Funny: dry, sarcastic, one small joke per scene that also teaches. Everyday words. Jokes come from the metaphor, not from random references. Never mean to the viewer.",
  eli5:
    "ELI5: words a ten-year-old knows, short sentences, one warm analogy carried all the way through. Name the real term once, after the analogy has landed.",
  fast:
    "Fast tech: dense and quick, zero filler, precise terms allowed if each is explained in under five words. Confident, a little smug. About 3 words per second.",
  story:
    "Story: a tiny narrative with a protagonist, a problem and a turn. Present tense. The explanation is the plot twist. Land the payoff as the resolution.",
};

export type CharacterBible = {
  id: string;
  name: string;
  bible: string;
  /** Allowed bracketed voice tags (ElevenLabs v3+ audio tags). */
  voiceTags: string[];
  /** Frozen descriptor used in every image prompt. */
  descriptor: string;
};

/** Frozen bundles for the original archetype presets (lib/canvas/presets.ts ids). */
export const CHARACTERS: Record<string, CharacterBible> = {
  dad: {
    id: "dad",
    name: "Sarcastic Suburban Dad",
    bible:
      "A suburban dad at the grill. Deadpan, short sentences, dad-joke timing, explains everything through barbecue, lawns, the family car and the group chat. Calls the viewer 'champ' at most once. Opens mid-thought, never with a greeting. Closes with a useful takeaway in his dry voice.",
    voiceTags: ["[deadpan]", "[sighs]", "[sarcastic]", "[chuckles]"],
    descriptor:
      "an original cartoon suburban dad in his forties, short brown beard, rolled-up flannel shirt, apron, holding grill tongs, warm 3D animated style",
  },
  cat: {
    id: "cat",
    name: "Futuristic Gadget Cat",
    bible:
      "A bright, bouncy robot-ish cat from the future with a pouch full of gadgets. Excited, fast, uses 'okay okay okay' at most once. Explains with an invented gadget that is really the metaphor. Opens with a surprising claim. Uses the gadget to show the final takeaway.",
    voiceTags: ["[excited]", "[giggles]", "[whispers]", "[curious]"],
    descriptor:
      "an original round blue-and-white cartoon cat with a glowing belly pouch and tiny antenna, big expressive eyes, glossy 3D toy style",
  },
  vigilante: {
    id: "vigilante",
    name: "Brooding Rooftop Vigilante",
    bible:
      "A brooding masked vigilante on a rainy rooftop. Low, gravelly, dramatic pauses, treats every concept like a case to crack. Short noir sentences. Never names real superheroes. Opens with a threat to ignorance. Closes by stating what cracked the case.",
    voiceTags: ["[whispers]", "[serious]", "[dramatic pause]", "[growls]"],
    descriptor:
      "an original masked vigilante in a dark charcoal suit with a short cape and red visor, on a rainy city rooftop at night, cinematic comic style",
  },
  wizard: {
    id: "wizard",
    name: "Wise Tech Wizard",
    bible:
      "An ancient, calm tech wizard with a long beard and a glowing laptop staff. Speaks in calm, slightly mystical lines, then translates the mysticism into plain words. One prophecy-style line per video at most. Opens with a riddle. Closes with a plain takeaway in a calm voice.",
    voiceTags: ["[calm]", "[mysterious]", "[chuckles]", "[whispers]"],
    descriptor:
      "an original elderly wizard with a long silver beard, deep purple robe with circuit-board embroidery, holding a staff topped with a glowing laptop, soft painterly 3D style",
  },
};

export function characterBible(character: { kind: string; presetId?: string; name?: string }): CharacterBible {
  if (character.kind === "preset" && character.presetId && CHARACTERS[character.presetId]) {
    return CHARACTERS[character.presetId];
  }
  const name = character.name?.trim() || "Custom host";
  return {
    id: "custom",
    name,
    bible: `${name}: a friendly, sincere host who talks like a smart friend, not a lecturer. Short sentences, one joke at most per scene.`,
    voiceTags: ["[curious]", "[excited]", "[serious]"],
    descriptor: `the uploaded character "${name}", matching the reference image exactly`,
  };
}

/**
 * Phrases checked by regex after writing. LLM "slop" is mostly lexical, so the
 * list stays ours to curate (Antislop, arXiv 2510.15061).
 */
export const BANNED_PHRASES: { pattern: RegExp; label: string }[] = [
  { pattern: /\bdelve\b/i, label: "delve" },
  { pattern: /\bin today'?s (world|video|fast-paced)/i, label: "in today's…" },
  { pattern: /\blet'?s dive (in|into)\b/i, label: "let's dive in" },
  { pattern: /\bgame[- ]changer\b/i, label: "game-changer" },
  { pattern: /\bunlock(s|ing)?\b/i, label: "unlock" },
  { pattern: /^\s*did you know\b/i, label: "Did you know… opener" },
  { pattern: /\bnext,? let'?s (look|talk)\b/i, label: "signpost" },
  { pattern: /\b(like and subscribe|smash that|hit (the )?(like|subscribe|bell))\b/i, label: "like and subscribe" },
  { pattern: /\b(hey|hi|hello) (guys|everyone|there)\b/i, label: "greeting" },
  { pattern: /\b(welcome back|in this video|today we('| a)re)\b/i, label: "intro" },
  { pattern: /\bit'?s not (just )?[^.?!]{1,40}, it'?s\b/i, label: "it's not X, it's Y" },
  { pattern: /\b(tapestry|realm|testament to|navigate the)\b/i, label: "slop word" },
];

export const CLICHE_VISUALS =
  "No cliché visuals: no lightbulb for an idea, rocket for growth, gears for a system, brain with circuits for AI, handshake for agreement, globe for the internet.";

export const HOOK_FORMULA_GUIDE = `curiosity_question: a specific question the viewer can't answer yet
myth_bust: names a common wrong belief and says it's wrong
surprising_number: a real number from the fact sheet that sounds wrong
stakes: what the viewer loses by not knowing this
in_medias_res: drops the viewer into the middle of the action
doing_it_wrong: "you've been doing X wrong"
pov: "POV:" framing that puts the viewer in a situation
contrast: two things everyone confuses, one line`;

/** Annotated exemplars: shown to the writer with why they work. */
export const EXEMPLARS = `<example tone="funny" character="Sarcastic Suburban Dad" duration="30">
s1 (hook): "Your password isn't stored anywhere. Not even by Google."
  why: myth-bust opens a gap in 9 words; topic noun "password" present.
s2 (setup): "So how does the site know you typed it right? It never saw it. That should bother you."
  why: restates the gap as a question; ends on an open question.
s3 (intuition): "It's like my famous rub. You can taste the brisket, but you can't un-smoke it back into paprika. That one-way smoking is called hashing."
  why: one metaphor carries the video; keyword "hashing" named after the analogy lands.
s4 (payoff): "The site hashes what you type and compares it to the hash it saved. Same rub, same brisket. Different rub? Locked out."
  why: answers the hook only here; reuses the metaphor.
s5 (outro): "The site can check a password by comparing the hashes."
  why: closes the original question with the practical result.
</example>
<example tone="eli5" character="Futuristic Gadget Cat" duration="30">
s1 (hook): "Why don't planes fall out of the sky?"
  why: curiosity question a child asks; answer withheld.
s2 (setup): "They're heavier than a car. Way heavier. So what's holding them up?"
  why: surprising contrast, ends on a question.
s3 (intuition): "Stick your hand out a car window and tilt it up. Feel that push? Wings do that, but huge."
  why: an analogy the viewer can feel; no jargon yet.
s4 (payoff): "Wings shove air down, and the air shoves the plane up. That push is called lift."
  why: answer + keyword "lift" lands at the end.
s5 (outro): "As wings move through air, they can keep making lift."
  why: connects the result to the plane in the opening question.
</example>`;
