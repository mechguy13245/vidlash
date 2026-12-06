import { structured } from "../claude";
import { HOOK_FORMULA_GUIDE, TONE_BIBLES } from "../playbook";
import {
  Angles,
  HOOK_CRITERIA,
  HookCandidates,
  HookPrefilter,
  PairVerdict,
  type FactSheet,
  type HookCandidate,
} from "../schemas";
import { ROLE, characterBlock, json, type AgentContext, type PipelineInput } from "./context";
import { mockAngles, mockHooks } from "./mock";

/** Stage 2: 5–8 deliberately different angles (Verbalized Sampling), one chosen. */
export async function generateAngles(input: PipelineInput, facts: FactSheet, ctx: AgentContext) {
  return structured({
    stage: "angles",
    system: [
      ROLE,
      `You propose angles for one video. An angle is a specific take with one core question the video opens
and only answers at the end, plus one everyday metaphor. Give 5 to 8 angles that are clearly different from
each other. For each, estimate how typical it is (est_probability); include at least two unusual angles below
0.2. Every angle must be payable from the fact sheet. Then choose the angle with the strongest curiosity gap
that the facts can fully pay off in ${input.duration} seconds.`,
    ],
    user: `<topic>${input.topic}</topic>
<tone>${TONE_BIBLES[input.tone]}</tone>
${characterBlock(input.character)}
<fact_sheet>${json(facts)}</fact_sheet>`,
    schema: Angles,
    ctx,
    mock: () => mockAngles(input),
  });
}

/** Stage 3: 10–20 hook candidates across at least four formulas. */
export async function generateHooks(
  input: PipelineInput,
  facts: FactSheet,
  angle: Angles["angles"][number],
  ctx: AgentContext,
  count = 12,
): Promise<HookCandidate[]> {
  const out = await structured({
    stage: "hooks",
    system: [
      ROLE,
      `You write opening lines (hooks). The hook is the first 3 seconds: about 7 words, at most 8, spoken in
character. It opens a specific curiosity gap and names the concrete topic noun. No greeting, no intro, no
"Did you know". Never promise anything the fact sheet can't pay off, and never exaggerate.
Formulas:
${HOOK_FORMULA_GUIDE}
Write ${count} hooks covering at least four different formulas. For each, estimate how typical it is
(est_probability); include several unusual ones below 0.2. Give each a frame-one on-screen text (at most 5
words) and a striking first frame. Use ids h1, h2, ...`,
    ],
    user: `<topic>${input.topic}</topic>
<tone>${TONE_BIBLES[input.tone]}</tone>
${characterBlock(input.character)}
<angle>${json(angle)}</angle>
<fact_sheet>${json(facts)}</fact_sheet>`,
    schema: HookCandidates,
    ctx,
    mock: () => ({ hooks: mockHooks(input) }),
  });
  const seen = new Set<string>();
  return out.hooks
    .map((h, i) => ({ ...h, hook_id: seen.has(h.hook_id) || !h.hook_id ? `h${i + 1}` : h.hook_id }))
    .filter((h) => (seen.has(h.hook_id) ? false : (seen.add(h.hook_id), true)));
}

const CRITERIA_TEXT = `curiosity_gap: poses a specific question or surprising claim the viewer can't answer yet
instant_clarity: understood on first hearing by a 10-year-old; at most 8 words before the gap is open
topic_noun: names the concrete subject (not "this", "something")
payable: the fact sheet contains the answer; no promise the video can't keep
not_misleading: no exaggeration relative to the facts ("always", "everyone", invented numbers)
in_voice: sounds like the character, uses their register, no banned phrases
visual: suggests a striking first frame`;

function judgeSystem(input: PipelineInput) {
  return `You judge opening lines for 30–60 second vertical educational videos narrated by ${input.character.name}.
Judge only against the criteria. Ignore length beyond what the criteria say, and do not prefer a hook because
it appears first or is more elaborate.
<criteria>
${CRITERIA_TEXT}
</criteria>`;
}

export type RankedHook = HookCandidate & { passed: number; wins: number; rank: number };

/**
 * Stage 4: bias-controlled ranking. A binary rubric prefilter scores every
 * hook (reason before verdict), then the top five play a pairwise round-robin,
 * each pair judged in both orders; a win counts only when both orders agree.
 * Runs in a fresh context with no generation history.
 */
export async function rankHooks(
  input: PipelineInput,
  facts: FactSheet,
  hooks: HookCandidate[],
  ctx: AgentContext,
): Promise<RankedHook[]> {
  const shuffled = [...hooks].sort((a, b) => hashStr(a.hook_id + input.topic) - hashStr(b.hook_id + input.topic));
  const pre = await structured({
    stage: "judge",
    system: [judgeSystem(input), `For every hook, answer each criterion PASS or FAIL with a one-sentence reason written before the verdict.`],
    user: `<fact_sheet>${json(facts.claims)}</fact_sheet>
${characterBlock(input.character)}
<candidates>${json(shuffled.map(({ hook_id, spoken, on_screen_text, first_frame }) => ({ hook_id, spoken, on_screen_text, first_frame })))}</candidates>`,
    schema: HookPrefilter,
    ctx,
    mock: (): HookPrefilter => ({
      results: shuffled.map((h, i) => ({
        hook_id: h.hook_id,
        checks: HOOK_CRITERIA.map((criterion, j) => ({ criterion, reason: "(mock)", pass: (i + j) % 5 !== 0 })),
      })),
    }),
  });

  const passed = new Map(pre.results.map((r) => [r.hook_id, r.checks.filter((c) => c.pass).length]));
  const critical = new Map(
    pre.results.map((r) => [r.hook_id, r.checks.some((c) => !c.pass && (c.criterion === "payable" || c.criterion === "not_misleading"))]),
  );
  const scored = hooks
    .map((h) => ({ ...h, passed: passed.get(h.hook_id) ?? 0, wins: 0, rank: 0 }))
    .sort((a, b) => Number(critical.get(a.hook_id)) - Number(critical.get(b.hook_id)) || b.passed - a.passed);

  const top = scored.slice(0, 5);
  const pairs: [RankedHook, RankedHook][] = [];
  for (let i = 0; i < top.length; i++) for (let j = i + 1; j < top.length; j++) pairs.push([top[i], top[j]]);

  const judge = (a: HookCandidate, b: HookCandidate) =>
    structured({
      stage: "judge",
      system: [judgeSystem(input), `Compare hook A and hook B against every criterion, then pick the one more likely to stop a viewer from swiping while staying true to the facts.`],
      user: `<fact_sheet>${json(facts.claims)}</fact_sheet>
<hook_a>${json({ spoken: a.spoken, on_screen_text: a.on_screen_text, first_frame: a.first_frame })}</hook_a>
<hook_b>${json({ spoken: b.spoken, on_screen_text: b.on_screen_text, first_frame: b.first_frame })}</hook_b>`,
      schema: PairVerdict,
      ctx,
      maxTokens: 4000,
      mock: () => ({ reason: "(mock)", winner: a.est_probability <= b.est_probability ? "A" : "B" }) as const,
    });

  const verdicts = await Promise.all(pairs.map(async ([a, b]) => [await judge(a, b), await judge(b, a)] as const));
  pairs.forEach(([a, b], i) => {
    const [ab, ba] = verdicts[i];
    if (ab.winner === "A" && ba.winner === "B") a.wins++;
    else if (ab.winner === "B" && ba.winner === "A") b.wins++;
  });

  const ranked = [...top.sort((a, b) => b.wins - a.wins || b.passed - a.passed), ...scored.slice(5)];
  return ranked.map((h, i) => ({ ...h, rank: i + 1 }));
}

function hashStr(s: string) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h;
}
