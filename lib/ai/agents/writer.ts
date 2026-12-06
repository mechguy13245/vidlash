import { structured } from "../claude";
import { lintScript, type LintIssue } from "../lint";
import { BANNED_PHRASES, CLICHE_VISUALS, EXEMPLARS, TONE_BIBLES, sceneBudgets, type Budget } from "../playbook";
import { Critique, ScriptDraft, Verdicts, type FactSheet, type HookCandidate } from "../schemas";
import { ROLE, characterBlock, json, type AgentContext, type PipelineInput } from "./context";
import { mockScript } from "./mock";

const RULES = `<rules>
- The hook is the chosen hook, word for word unless it breaks a rule. At most 8 words.
- One metaphor for the whole video, introduced in the intuition scene and reused in the payoff.
- One idea per scene. End every scene except the outro on a small open question or reveal (exit_hook),
  and make the next scene start by answering it.
- Withhold the main answer until the payoff scene. The outro is an abrupt in-character button, ideally
  looping back to the hook. No "like and subscribe", no recap list, no greeting, no "in this video".
- Talk to "you" as "I". Short sentences. Reading level of a ten-year-old.
- Use only facts from <fact_sheet>; list the claim_ids each scene relies on. Simplify without becoming false:
  no "always", "never", "everyone" or superlatives unless the claim says so.
- Spell every number as spoken ("three hundred", not "300"). On-screen text may use digits from the fact sheet.
- caption_emphasis: one or two keywords per scene, copied verbatim from that scene's dialogue.
- Hit every word budget within ±10%. Keep scene_id, kind and beat exactly as given in <budgets>.
- Avoid: ${BANNED_PHRASES.map((b) => b.label).join(", ")}.
- ${CLICHE_VISUALS}
</rules>`;

/** Cacheable prefix shared by writing, critique and rewrite: role, rules, character, tone, exemplars. */
function writerPrefix(input: PipelineInput) {
  return [ROLE, RULES, characterBlock(input.character), `<tone_bible>${TONE_BIBLES[input.tone]}</tone_bible>`, `<examples>\n${EXEMPLARS}\n</examples>`];
}

function budgetTable(budgets: Budget[]) {
  return budgets.map((b) => `${b.scene_id} | ${b.kind} | ${b.beat} | ${b.seconds}s | ${b.words} words`).join("\n");
}

/** Stage 5: the scene-segmented script on the strongest model. */
export async function writeScript(
  input: PipelineInput,
  facts: FactSheet,
  angle: unknown,
  hook: HookCandidate,
  ctx: AgentContext,
) {
  const budgets = sceneBudgets(input.duration, input.tone);
  return structured({
    stage: "writer",
    system: writerPrefix(input),
    user: `<fact_sheet>${json(facts)}</fact_sheet>
<angle>${json(angle)}</angle>
<hook>${json({ spoken: hook.spoken, on_screen_text: hook.on_screen_text, first_frame: hook.first_frame, payoff_claim_ids: hook.payoff_claim_ids })}</hook>
<budgets>
scene_id | kind | beat | seconds | words
${budgetTable(budgets)}
</budgets>
Write the ${input.duration}-second script about "${input.topic}".`,
    schema: ScriptDraft,
    ctx,
    mock: () => mockScript(input, hook, budgets),
  });
}

/**
 * Stage 6: code lint first, then (only if something failed) one critique and
 * a targeted rewrite of the failing scenes. At most `rounds` rounds; stops as
 * soon as the checks pass, because later rounds flatten the writing.
 */
export async function lintCritiqueRewrite(
  input: PipelineInput,
  facts: FactSheet,
  draft: ScriptDraft,
  ctx: AgentContext,
  rounds = 1,
): Promise<{ script: ScriptDraft; issues: LintIssue[]; rounds: number }> {
  const budgets = sceneBudgets(input.duration, input.tone);
  let script = draft;
  let issues = lintScript(script, budgets, facts);
  let done = 0;
  while (issues.length && done < rounds) {
    done++;
    const critique = await structured({
      stage: "critic",
      system: [
        ...writerPrefix(input),
        `You are the editor. Using the automatic check failures as hard facts, list concrete fixes. Also judge:
does each scene end on an open question, is the main answer withheld until the payoff, is the hook paid off
without exaggeration, is there exactly one metaphor? Only name scenes that need changes.`,
      ],
      user: `<fact_sheet>${json(facts.claims)}</fact_sheet>
<budgets>\n${budgetTable(budgets)}\n</budgets>
<script>${json(script)}</script>
<check_failures>\n${issues.map((i) => `- ${i.message}`).join("\n")}\n</check_failures>`,
      schema: Critique,
      ctx,
      mock: () => ({ issues: [], scenes_to_rewrite: [...new Set(issues.map((i) => i.scene_id).filter((id) => id !== "all"))] }),
    });
    const targets = new Set(critique.scenes_to_rewrite.length ? critique.scenes_to_rewrite : issues.map((i) => i.scene_id));
    const rewritten = await structured({
      stage: "writer",
      system: writerPrefix(input),
      user: `<fact_sheet>${json(facts)}</fact_sheet>
<budgets>\n${budgetTable(budgets)}\n</budgets>
<script>${json(script)}</script>
<fixes>
${issues.map((i) => `- ${i.message}`).join("\n")}
${critique.issues.map((i) => `- ${i.scene_id}: ${i.problem} → ${i.fix}`).join("\n")}
</fixes>
Rewrite only these scenes: ${[...targets].join(", ")}. Return the whole script with every other scene unchanged.`,
      schema: ScriptDraft,
      ctx,
      mock: () => fixMockScript(script, budgets),
    });
    // Enforce "only the failing scenes change" in code.
    script = {
      ...rewritten,
      scenes: budgets.map((b, i) => {
        const before = script.scenes.find((s) => s.scene_id === b.scene_id) ?? script.scenes[i];
        const after = rewritten.scenes.find((s) => s.scene_id === b.scene_id) ?? rewritten.scenes[i];
        return targets.has(b.scene_id) || targets.has("all") || !before ? after ?? before : before;
      }).filter(Boolean),
    };
    issues = lintScript(script, budgets, facts);
  }
  return { script, issues, rounds: done };
}

/** Stage 7: map every factual assertion to a claim; rewrite scenes with unsupported or overstated ones. */
export async function verifyClaims(input: PipelineInput, facts: FactSheet, script: ScriptDraft, ctx: AgentContext) {
  const verdicts = await structured({
    stage: "verifier",
    system: [
      `You fact-check short educational scripts against a fact sheet. Extract every factual assertion from each
scene (ignore jokes, metaphors clearly framed as metaphors, and questions). Match each to a claim. Mark it
"overstated" when it simplifies a claim into something false (always, never, everyone, rounded numbers,
superlatives), "unsupported" when no claim backs it. Suggest a fix that keeps the punch.`,
    ],
    user: `<fact_sheet>${json(facts.claims)}</fact_sheet>
<script>${json(script.scenes.map(({ scene_id, dialogue, on_screen_text }) => ({ scene_id, dialogue, on_screen_text })))}</script>`,
    schema: Verdicts,
    ctx,
    mock: () => ({ verdicts: [] }),
  });
  const bad = verdicts.verdicts.filter((v) => v.status !== "supported");
  if (!bad.length) return { script, verdicts: verdicts.verdicts, fixed: [] as string[] };

  const budgets = sceneBudgets(input.duration, input.tone);
  const targets = [...new Set(bad.map((v) => v.scene_id))];
  const rewritten = await structured({
    stage: "writer",
    system: writerPrefix(input),
    user: `<fact_sheet>${json(facts)}</fact_sheet>
<budgets>\n${budgetTable(budgets)}\n</budgets>
<script>${json(script)}</script>
<fact_check_failures>
${bad.map((v) => `- ${v.scene_id}: "${v.assertion}" is ${v.status}. ${v.fix}`).join("\n")}
</fact_check_failures>
Rewrite only these scenes so every assertion is supported: ${targets.join(", ")}. Return the whole script.`,
    schema: ScriptDraft,
    ctx,
    mock: () => script,
  });
  return {
    script: {
      ...script,
      scenes: script.scenes.map((s) => (targets.includes(s.scene_id) ? rewritten.scenes.find((r) => r.scene_id === s.scene_id) ?? s : s)),
    },
    verdicts: verdicts.verdicts,
    fixed: targets,
  };
}

function fixMockScript(script: ScriptDraft, budgets: Budget[]): ScriptDraft {
  return {
    ...script,
    scenes: script.scenes.map((s, i) => {
      const b = budgets[i];
      if (!b) return s;
      const ws = s.dialogue.replace(/\d+/g, "some").split(/\s+/);
      const dialogue = ws.slice(0, Math.max(b.beat === "hook" ? 3 : 1, Math.round(b.words * 1.05))).join(" ");
      const emphasis = s.caption_emphasis.filter((k) => dialogue.toLowerCase().includes(k.toLowerCase()));
      return { ...s, dialogue, caption_emphasis: emphasis.length ? emphasis : [ws[0] ?? "it"] };
    }),
  };
}
