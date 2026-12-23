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
Speak like a sincere, funny friend. Open on the question quickly and use each line to build or deliver the answer.`;

export function characterBlock(c: CharacterBible) {
  return `<character_bible name="${c.name}">
${c.bible}
Allowed voice tags (at most one per sentence): ${c.voiceTags.join(" ")}
</character_bible>`;
}

export const json = (v: unknown) => JSON.stringify(v, null, 1);
