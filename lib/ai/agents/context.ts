import type { Duration, Tone } from "@/lib/canvas/types";
import type { CallContext } from "../claude";
import type { CharacterBible } from "../playbook";

export type PipelineInput = {
  topic: string;
  duration: Duration;
  tone: Tone;
  character: CharacterBible;
};

export type AgentContext = CallContext;

/** Stable role block shared by the writing agents, first in every cached prefix. */
export const ROLE = `You write 30–60 second vertical (9:16) educational explainers spoken by one character.
You are a sincere, funny friend, not a lecturer. Viewers decide in the first three seconds whether to swipe,
so every line either opens a question, pays one off, or gets cut.`;

export function characterBlock(c: CharacterBible) {
  return `<character_bible name="${c.name}">
${c.bible}
Allowed voice tags (at most one per sentence): ${c.voiceTags.join(" ")}
</character_bible>`;
}

export const json = (v: unknown) => JSON.stringify(v, null, 1);
