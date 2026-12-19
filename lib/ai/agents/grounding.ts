import { isMockAI, researchWithWebSearch, structured } from "../claude";
import { FactSheet } from "../schemas";
import { json, type AgentContext, type PipelineInput } from "./context";
import { mockFactSheet, mockResearch } from "./mock";

/**
 * Stage 1: research the topic on the web, then distil the notes into atomic,
 * sourced claims. The writer may only state facts that have a claim_id.
 */
export async function groundTopic(input: PipelineInput, ctx: AgentContext): Promise<FactSheet> {
  const research = await researchWithWebSearch({
    system: `You research topics for short educational videos. Find the core mechanism, one or two surprising
but true facts with exact numbers, and the most common misconceptions. Prefer primary sources, official
documentation, encyclopedias and peer-reviewed work over blogs. For every fact, keep the URL and copy the
exact supporting sentence. Say plainly when sources disagree or a popular "fact" has no source.`,
    user: `Topic: ${input.topic}\nAudience: curious viewers scrolling short-form video, no background knowledge.\nResearch it and write your notes as a list of facts, each with its URL and a verbatim quote.`,
    maxSearches: 5,
    ctx,
    mock: () => mockResearch(input.topic),
  });

  const facts = await structured({
    stage: "grounding",
    system: [
      `You turn research notes into a fact sheet of atomic claims for a short educational video.
Rules: one fact per claim, in plain English. Every claim must cite a source_url from <retrieved_urls> and quote
supporting text from the notes. List every number exactly as it may appear on screen. Mark a claim low
confidence when only one weak source supports it. Never add facts that are not in the notes.`,
    ],
    user: `<topic>${input.topic}</topic>
<retrieved_urls>${json(research.urls)}</retrieved_urls>
<notes>
${research.notes}
</notes>`,
    schema: FactSheet,
    ctx,
    mock: () => mockFactSheet(input, research.urls[0] ?? ""),
  });

  // Keep only claims whose source was actually retrieved.
  const allowed = new Set(research.urls);
  if (!allowed.size && isMockAI()) return facts;
  const kept = facts.claims.filter((c) => allowed.has(c.source_url));
  if (kept.length < facts.claims.length) {
    const dropped = facts.claims.filter((c) => !allowed.has(c.source_url)).map((c) => c.source_url);
    console.warn(`[vidlash] grounding dropped ${dropped.length}/${facts.claims.length} claims with unretrieved sources`, dropped);
  }
  return { ...facts, claims: kept };
}
