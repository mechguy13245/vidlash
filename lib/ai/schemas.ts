/**
 * Typed outputs for every pipeline stage. Kept flat and enum-heavy for the
 * Messages API's structured outputs: no records, no unions, no length limits
 * (counts and budgets are enforced in code by lint.ts). Changing a schema
 * invalidates the prompt cache, so bump SCHEMA_VERSION when you do.
 */
import { z } from "zod";

export const SCHEMA_VERSION = "2026-12-06.1";

// 1. Grounding
export const Claim = z.object({
  claim_id: z.string().describe('Short id like "c1"'),
  claim: z.string().describe("One atomic fact in plain English"),
  source_url: z.string().describe("A URL from the research notes that supports the claim"),
  quote: z.string().describe("Supporting text copied from that source"),
  numbers: z.array(z.string()).describe("Every number in the claim, as it may appear on screen"),
  confidence: z.enum(["high", "medium", "low"]),
});
export const FactSheet = z.object({
  topic_summary: z.string().describe("Two sentences a 12-year-old would understand"),
  claims: z.array(Claim).describe("8 to 15 atomic claims"),
  misconceptions: z.array(z.string()).describe("Common wrong beliefs about the topic, useful for myth-bust hooks"),
});
export type FactSheet = z.infer<typeof FactSheet>;

// 2. Angles
export const Angle = z.object({
  angle_id: z.string(),
  angle: z.string().describe("The specific take, in one sentence"),
  core_question: z.string().describe("The question the video opens and only answers at the end"),
  metaphor: z.string().describe("The one everyday metaphor that carries the explanation"),
  claim_ids: z.array(z.string()),
  est_probability: z.number().describe("How typical this angle is, 0 to 1. Include unusual ones (below 0.2)"),
});
export const Angles = z.object({
  angles: z.array(Angle).describe("5 to 8 clearly different angles"),
  chosen_angle_id: z.string().describe("The angle with the strongest curiosity gap that the facts can pay off"),
});
export type Angles = z.infer<typeof Angles>;

// 3. Hooks
export const HOOK_FORMULAS = [
  "curiosity_question",
  "myth_bust",
  "surprising_number",
  "stakes",
  "in_medias_res",
  "doing_it_wrong",
  "pov",
  "contrast",
] as const;
export const HookCandidate = z.object({
  hook_id: z.string(),
  formula: z.enum(HOOK_FORMULAS),
  spoken: z.string().describe("The first spoken line, at most about 8 words, in character"),
  on_screen_text: z.string().describe("Frame-one text, at most 5 words"),
  first_frame: z.string().describe("What the viewer sees at 0.0 seconds"),
  payoff_claim_ids: z.array(z.string()).describe("Claims that answer the hook"),
  est_probability: z.number().describe("How typical this hook is, 0 to 1"),
});
export type HookCandidate = z.infer<typeof HookCandidate>;
export const HookCandidates = z.object({ hooks: z.array(HookCandidate) });

// 4. Judge
export const HOOK_CRITERIA = [
  "curiosity_gap",
  "instant_clarity",
  "topic_noun",
  "payable",
  "not_misleading",
  "in_voice",
  "visual",
] as const;
export const HookCheck = z.object({
  criterion: z.enum(HOOK_CRITERIA),
  reason: z.string().describe("One sentence, written before the verdict"),
  pass: z.boolean(),
});
export const HookPrefilter = z.object({
  results: z.array(z.object({ hook_id: z.string(), checks: z.array(HookCheck) })),
});
export type HookPrefilter = z.infer<typeof HookPrefilter>;
export const PairVerdict = z.object({
  reason: z.string().describe("Compare both hooks against the criteria before choosing"),
  winner: z.enum(["A", "B", "tie"]),
});

// 5–6. Script
export const SCENE_KINDS = ["hook_talking", "body_voiceover", "outro_talking"] as const;
export const BEATS = ["hook", "setup", "intuition", "mechanism", "example", "payoff", "outro"] as const;
export const ScriptScene = z.object({
  scene_id: z.string().describe("Copy from the budget table. Never renumber"),
  kind: z.enum(SCENE_KINDS),
  beat: z.enum(BEATS),
  dialogue: z.string().describe("Exactly what the character says. Numbers spelled as spoken"),
  exit_hook: z.string().describe('The open question this scene hands to the next one. "" for the outro'),
  claim_ids: z.array(z.string()),
  caption_emphasis: z.array(z.string()).describe("1 or 2 keywords that appear verbatim in the dialogue"),
  on_screen_text: z.string().describe("At most 5 words. Numbers must come from the fact sheet"),
  visual_idea: z.string().describe("One concrete, non-cliché image for this scene"),
});
export type ScriptScene = z.infer<typeof ScriptScene>;
export const ScriptDraft = z.object({
  title: z.string().describe("Short video title, at most 8 words"),
  scenes: z.array(ScriptScene),
  loop_line: z.string().describe('Optional last line that flows back into the first line, or ""'),
});
export type ScriptDraft = z.infer<typeof ScriptDraft>;

export const Critique = z.object({
  issues: z.array(
    z.object({
      scene_id: z.string(),
      problem: z.string(),
      fix: z.string().describe("A precise instruction for the rewrite"),
    }),
  ),
  scenes_to_rewrite: z.array(z.string()),
});
export type Critique = z.infer<typeof Critique>;

// 7. Claim verification
export const Verdicts = z.object({
  verdicts: z.array(
    z.object({
      scene_id: z.string(),
      assertion: z.string().describe("One factual assertion made in the scene"),
      claim_id: z.string().describe('The matching claim, or "" if none'),
      status: z.enum(["supported", "overstated", "unsupported"]),
      fix: z.string().describe('How to make it true without losing punch, or ""'),
    }),
  ),
});
export type Verdicts = z.infer<typeof Verdicts>;

// 8. Storyboard
export const SHOT_TYPES = [
  "extreme_close_up",
  "close_up",
  "medium",
  "wide",
  "overhead",
  "insert",
  "diagram",
  "macro_cross_section",
] as const;
export const StoryboardScene = z.object({
  scene_id: z.string(),
  shot_type: z.enum(SHOT_TYPES),
  camera_move: z.enum(["static", "push_in", "pull_out", "pan", "tilt", "handheld"]),
  subject: z.string(),
  action: z.string(),
  setting: z.string(),
  show_character: z.boolean().describe("True for talking scenes; usually false for body scenes"),
  emotion: z.enum(["curious", "excited", "serious", "amused", "surprised", "warm", "smug"]),
  cue_word: z.string().describe("The visual change lands on this spoken word (verbatim in the dialogue)"),
  energy: z.enum(["low", "mid", "high"]),
  voice_tag: z.string().describe('One allowed voice direction tag from the character bible, or ""'),
  pause_after_ms: z.number().describe("Pause after the line, 0 to 600"),
});
export type StoryboardScene = z.infer<typeof StoryboardScene>;
export const Storyboard = z.object({ scenes: z.array(StoryboardScene) });
export type Storyboard = z.infer<typeof Storyboard>;
