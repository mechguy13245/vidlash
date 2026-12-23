import { closingDirection } from "@/lib/lessons/closure";
import { structured } from "../claude";
import { lintScript } from "../lint";
import { CLICHE_VISUALS, sceneBudgets, type CharacterBible } from "../playbook";
import { ScriptScene, Storyboard, type FactSheet, type ScriptDraft, type StoryboardScene } from "../schemas";
import { ROLE, characterBlock, json, type AgentContext, type PipelineInput } from "./context";
import { mockStoryboard } from "./mock";

/** Stage 8: shots, camera, emotion, cue words and voice direction per scene. */
export async function buildStoryboard(input: PipelineInput, script: ScriptDraft, ctx: AgentContext) {
  const board = await structured({
    stage: "storyboard",
    system: [
      `You storyboard 9:16 vertical explainers. For each scene pick a shot, a camera move, a concrete subject,
action and setting. Talking scenes (hook, outro) show the character in a close-up or medium shot. Body scenes
favour inserts, diagrams, macro cross-sections and close-ups WITHOUT the character. Land each visual change on
a cue_word copied verbatim from the dialogue. Never use the same energy three scenes in a row. Keep one
consistent setting and the running metaphor across scenes. ${CLICHE_VISUALS}
Voice: pick at most one voice tag per scene from the character's allowed list, or "".`,
      characterBlock(input.character),
    ],
    user: `<script>${json(script.scenes)}</script>`,
    schema: Storyboard,
    ctx,
    mock: () => mockStoryboard(script),
  });
  const scriptIds = script.scenes.map((scene) => scene.scene_id);
  const boardIds = board.scenes.map((scene) => scene.scene_id);
  if (new Set(scriptIds).size !== scriptIds.length) throw new Error("Script contains duplicate scene IDs");
  if (new Set(boardIds).size !== boardIds.length) throw new Error("Storyboard contains duplicate scene IDs");
  if (scriptIds.length !== boardIds.length || scriptIds.some((id) => !boardIds.includes(id))) {
    throw new Error("Storyboard scene IDs do not match the script");
  }
  // Match by ID so reordered model output cannot pair dialogue with the wrong shot.
  const fallback = mockStoryboard(script).scenes;
  return {
    scenes: script.scenes.map((s, i) => {
      const row = board.scenes.find((b) => b.scene_id === s.scene_id)!;
      const cue = s.dialogue.toLowerCase().includes(row.cue_word.toLowerCase()) ? row.cue_word : fallback[i].cue_word;
      const tag = input.character.voiceTags.includes(row.voice_tag) ? row.voice_tag : "";
      return { ...row, scene_id: s.scene_id, cue_word: cue, voice_tag: tag, pause_after_ms: clamp(row.pause_after_ms, 0, 600) };
    }),
  };
}

const STYLE_BLOCK =
  "vertical 9:16 frame, bold flat colours with soft 3D shading, clean composition with empty space in the top third for captions, high contrast, no text, no watermark, no logos";
const SHOT_WORDS: Record<StoryboardScene["shot_type"], string> = {
  extreme_close_up: "extreme close-up",
  close_up: "close-up",
  medium: "medium shot",
  wide: "wide shot",
  overhead: "overhead top-down shot",
  insert: "insert shot of a single object",
  diagram: "clean explanatory diagram illustration",
  macro_cross_section: "macro cross-section cutaway",
};

/**
 * Stage 9: render prompts are assembled in code from frozen blocks, with the
 * LLM only filling the variable slots. This keeps the character and style
 * consistent across scenes and regenerations.
 */
export function renderPrompt(row: StoryboardScene, character: CharacterBible) {
  return [
    STYLE_BLOCK,
    row.show_character ? `Character: ${character.descriptor}, ${row.emotion} expression, facing camera` : "",
    `${SHOT_WORDS[row.shot_type]}, camera ${row.camera_move.replace("_", " ")}`,
    `${row.subject}; ${row.action}; setting: ${row.setting}`,
    `Avoid: extra characters, real people, brand logos, lightbulbs, rockets, gears, distorted hands, text artefacts`,
  ]
    .filter(Boolean)
    .join(". ");
}

/**
 * Rewrites one scene in place: same scene_id and beat, same word budget, and it
 * keeps the hand-offs from the previous scene's exit_hook and into the next scene.
 * The whole script goes in as read-only context.
 */
export async function rewriteScene(
  input: PipelineInput,
  facts: FactSheet | null,
  script: ScriptDraft,
  sceneId: string,
  instruction: string,
  ctx: AgentContext,
) {
  const budgets = sceneBudgets(input.duration, input.tone);
  const index = script.scenes.findIndex((s) => s.scene_id === sceneId);
  if (index < 0) throw new Error(`Unknown scene ${sceneId}`);
  const target = script.scenes[index];
  const budget = budgets.find((b) => b.scene_id === sceneId) ?? budgets[Math.min(index, budgets.length - 1)];
  const scene = await structured({
    stage: "sceneRewrite",
    system: [ROLE, characterBlock(input.character)],
    user: `<fact_sheet>${json(facts?.claims ?? [])}</fact_sheet>
<script>${json(script.scenes.map((s) => (s.scene_id === sceneId ? { ...s, edit_target: true } : s)))}</script>
<edit_target scene_id="${sceneId}" beat="${target.beat}" kind="${target.kind}" word_budget="${budget.words}" />
<instruction>${instruction || "Make this scene punchier without changing what it teaches."}</instruction>
Rewrite only the edit target. Keep its scene_id, kind and beat. Stay within ±10% of the word budget.
${index === script.scenes.length - 1
      ? closingDirection + " Leave exit_hook empty."
      : "Answer the previous scene's exit_hook and hand off to the next scene."}
Use only fact-sheet facts. Spell numbers as spoken.`,
    schema: ScriptScene,
    ctx,
    mock: () => ({ ...target, dialogue: target.dialogue.replace(/\.$/, "!") }),
  });
  const next = { ...scene, scene_id: target.scene_id, kind: target.kind, beat: target.beat };
  const updated = { ...script, scenes: script.scenes.map((s) => (s.scene_id === sceneId ? next : s)) };
  const issues = facts ? lintScript(updated, budgets, facts).filter((i) => i.scene_id === sceneId) : [];
  return { scene: next, issues };
}

function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : 0));
}
