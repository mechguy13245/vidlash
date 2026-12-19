/**
 * Runs the script pipeline's stages in the same order as the Inngest
 * function (lib/inngest/functions.ts → scriptPipeline), without Inngest or a
 * signed-in user, and prints each stage's result plus the total cost.
 *
 *   npm run try:script -- "How GPS finds your phone" [30|60] [funny|eli5|fast|story]
 *
 * Uses local lessons by default. VIDLASH_PIPELINE_FIXTURES=1 tests the synthetic stages. Live Anthropic requests require
 * the explicit VIDLASH_AI_LIVE=1 setting.
 */
import { groundTopic } from "@/lib/ai/agents/grounding";
import { generateAngles, generateHooks, rankHooks } from "@/lib/ai/agents/hooks";
import { lintCritiqueRewrite, verifyClaims, writeScript } from "@/lib/ai/agents/writer";
import { buildStoryboard, renderPrompt } from "@/lib/ai/agents/storyboard";
import type { PipelineInput } from "@/lib/ai/agents/context";
import { characterBible, sceneBudgets } from "@/lib/ai/playbook";
import { lintScript } from "@/lib/ai/lint";
import { isMockAI } from "@/lib/ai/claude";
import { modelFor, type Stage } from "@/lib/ai/models";
import { store, usingMemoryStore, type LlmCallRecord } from "@/lib/server/store";
import type { Duration, Tone } from "@/lib/canvas/types";

const [topic = "How do rainbows form?", dur = "30", tone = "eli5"] = process.argv.slice(2);

const p: PipelineInput = {
  topic,
  duration: Number(dur) as Duration,
  tone: tone as Tone,
  character: characterBible({ kind: "preset", presetId: "dad" }),
};
// No run id: nothing is tied to a real pipeline_runs row. Run with DATABASE_URL
// blank (the npm script does) so usage goes to the in-memory store, not the database.
const ctx = {};

async function stage<T>(name: string, fn: () => Promise<T>) {
  const t = Date.now();
  process.stdout.write(`▸ ${name} … `);
  const out = await fn();
  console.log(`ok (${((Date.now() - t) / 1000).toFixed(1)}s)`);
  return out;
}

async function main() {
  const stages: Stage[] = ["grounding", "angles", "hooks", "judge", "writer", "critic", "verifier", "storyboard"];
  if (!usingMemoryStore()) throw new Error("Run with DATABASE_URL= so test usage is not written to the database.");
  if(isMockAI() && process.env.VIDLASH_PIPELINE_FIXTURES!=="1"){
    const {RequestBody,writeLesson}=await import("../lib/lessons/author");
    const lesson=await writeLesson(RequestBody.parse({id:crypto.randomUUID(),prompt:p.topic,duration:p.duration}));
    console.log("Local",lesson.mode,"lesson · no provider calls");
    console.log(lesson.title);
    for(const scene of lesson.scenes) console.log("\n"+scene.heading+"\n"+scene.narration);
    if(lesson.sources.length) console.log(lesson.sources.join("\n"));
    return;
  }
  console.log(`Mode: ${isMockAI() ? "MOCK (no Claude calls)" : "real Claude API"}`);
  console.log(`Models: ${stages.map((s) => `${s}=${modelFor(s).model}/${modelFor(s).effort}`).join(", ")}`);
  console.log(`Topic: "${p.topic}" · ${p.duration}s · ${p.tone} · ${p.character.name}\n`);

  const facts = await stage("ground (web search)", () => groundTopic(p, ctx));
  if (!facts.claims.length) throw new Error("Research found no sourced facts.");
  const angles = await stage("angles", () => generateAngles(p, facts, ctx));
  const angle = angles.angles.find((a) => a.angle_id === angles.chosen_angle_id) ?? angles.angles[0];
  const hooks = await stage("hooks", () => generateHooks(p, facts, angle, ctx));
  const ranked = await stage("judge hooks", () => rankHooks(p, facts, hooks, ctx));
  const hook = ranked[0];
  const draft = await stage("write", () => writeScript(p, facts, angle, hook, ctx));
  const checked = await stage("lint + critique", () => lintCritiqueRewrite(p, facts, draft, ctx));
  const verified = await stage("verify claims", () => verifyClaims(p, facts, checked.script, ctx));
  const board = await stage("storyboard", () => buildStoryboard(p, verified.script, ctx));

  console.log(`\nFacts: ${facts.claims.length} claims from ${new Set(facts.claims.map((c) => c.source_url)).size} sources`);
  console.log(`Angles: ${angles.angles.length} → "${angle.angle_id}"`);
  console.log(`Hooks: ${ranked.length} → "${hook.spoken}"`);
  console.log(`Lint issues left: ${checked.issues.length}${checked.issues.map((i) => `\n   - ${i.scene_id} ${i.rule}: ${i.message}`).join("")}`);
  console.log(`Fact-check: ${verified.verdicts.length} verdicts, scenes fixed: ${verified.fixed.join(", ") || "none"}`);
  // The pipeline lints before fact-checking; check the final, fact-checked script too.
  const finalIssues = lintScript(verified.script, sceneBudgets(p.duration, p.tone), facts);
  const words = verified.script.scenes.reduce((n, sc) => n + sc.dialogue.split(/\s+/).filter(Boolean).length, 0);
  console.log(`Final script: ${words} words, lint issues after fact-check: ${finalIssues.length}${finalIssues.map((i) => `\n   - ${i.scene_id} ${i.rule}: ${i.message}`).join("")}`);
  if (board.scenes.length !== verified.script.scenes.length)
    throw new Error(`Storyboard has ${board.scenes.length} scenes for ${verified.script.scenes.length} script scenes`);

  console.log(`\n=== ${verified.script.title} ===`);
  verified.script.scenes.forEach((s, i) => {
    console.log(`\n[${s.scene_id}] ${s.dialogue}`);
    console.log(`   visual: ${s.visual_idea}`);
    console.log(`   image prompt: ${renderPrompt(board.scenes[i], p.character).slice(0, 160)}…`);
  });

  const calls = (store as unknown as { calls?: LlmCallRecord[] }).calls ?? [];
  const total = calls.reduce((n, c) => n + c.costUsd, 0);
  const tokens = calls.reduce((n, c) => n + c.inputTokens + c.outputTokens, 0);
  const searches = calls.reduce((n, c) => n + c.webSearches, 0);
  console.log(`\nLLM calls: ${calls.length} · ${tokens.toLocaleString()} tokens · ${searches} web searches · cost $${total.toFixed(4)}`);
  console.log(`Models used: ${[...new Set(calls.map((c) => c.model))].join(", ")}`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error("\nFAILED:", e);
    process.exit(1);
  },
);
