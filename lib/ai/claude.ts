import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { costUsd, modelFor, supportsFallbacks, type Stage, type Usage } from "./models";
import { store } from "@/lib/server/store";

/**
 * Mock inference is the default. A configured Claude credential remains unused
 * until VIDLASH_AI_LIVE=1 is explicitly set.
 */
export function isMockAI() {
  // Live inference is opt-in. A configured credential must never silently turn
  // a local development run into a paid request.
  return process.env.VIDLASH_OFFLINE === "1" || process.env.VIDLASH_AI_MOCK === "1" || process.env.VIDLASH_AI_LIVE !== "1";
}

/** Refusal fallbacks (Opus/Sonnet/Fable); Haiku has none, so it gets neither field. */
function fallbackParams(model: string) {
  return supportsFallbacks(model)
    ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
    : {};
}

let client: Anthropic | undefined;
function anthropic() {
  client ??= new Anthropic();
  return client;
}

export class RefusalError extends Error {}

export type CallContext = { runId?: string; userId?: string };

type StructuredArgs<S extends z.ZodType> = {
  stage: Stage;
  /** Stable prefix blocks (role, rules, bibles, exemplars). Cached across calls. */
  system: string[];
  /** Per-call data and task. */
  user: string;
  schema: S;
  /** Deterministic output used in mock mode. */
  mock: () => z.infer<S>;
  ctx?: CallContext;
  maxTokens?: number;
};

/**
 * One structured-output call. Uses the Messages API's native structured output
 * (output_config.format), effort per stage, a cached system prefix and
 * server-side refusal fallbacks. Every call's usage is logged with its cost.
 */
export async function structured<S extends z.ZodType>(args: StructuredArgs<S>): Promise<z.infer<S>> {
  const { model, effort } = modelFor(args.stage);
  if (isMockAI()) {
    const out = args.mock();
    await log(args, model, { input_tokens: 0, output_tokens: 0 }, true);
    return out;
  }
  const system = args.system.map((text, i) => ({
    type: "text" as const,
    text,
    ...(i === args.system.length - 1 ? { cache_control: { type: "ephemeral" as const } } : {}),
  }));
  const response = await anthropic().beta.messages.parse({
    model,
    max_tokens: args.maxTokens ?? 16000,
    ...fallbackParams(model),
    system,
    messages: [{ role: "user", content: args.user }],
    output_config: { effort, format: betaZodOutputFormat(args.schema) },
  });
  await log(args, response.model, response.usage);
  if (response.stop_reason === "refusal") throw new RefusalError(`${args.stage}: request declined`);
  if (response.stop_reason === "max_tokens") throw new Error(`${args.stage}: output hit max_tokens`);
  if (response.parsed_output == null) throw new Error(`${args.stage}: output did not match the schema`);
  return response.parsed_output as z.infer<S>;
}

/**
 * A free-text call with Claude's server-side web search, used for grounding.
 * Returns the model's notes plus every URL it actually retrieved, so the
 * structured fact sheet that follows can only cite pages that were read.
 */
export async function researchWithWebSearch(args: {
  system: string;
  user: string;
  maxSearches: number;
  ctx?: CallContext;
  mock: () => { notes: string; urls: string[] };
}) {
  const { model, effort } = modelFor("grounding");
  if (isMockAI()) {
    await log({ stage: "grounding", ctx: args.ctx }, model, { input_tokens: 0, output_tokens: 0 }, true);
    return args.mock();
  }
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: args.user }];
  const notes: string[] = [];
  const urls = new Set<string>();
  // A long server-tool turn can pause; send it back so the server continues it.
  for (let turn = 0; turn < 4; turn++) {
    const response = await anthropic()
      .beta.messages.stream({
        model,
        max_tokens: 32000,
        ...fallbackParams(model),
        system: [{ type: "text", text: args.system, cache_control: { type: "ephemeral" } }],
        tools: [{ type: "web_search_20260318", name: "web_search", max_uses: args.maxSearches }],
        output_config: { effort },
        messages,
      })
      .finalMessage();
    await log({ stage: "grounding", ctx: args.ctx }, response.model, response.usage);
    for (const block of response.content) {
      if (block.type === "text") notes.push(block.text);
      if (block.type === "web_search_tool_result" && Array.isArray(block.content)) {
        for (const r of block.content) if (r.type === "web_search_result") urls.add(r.url);
      }
    }
    if (response.stop_reason === "refusal") throw new RefusalError("grounding: request declined");
    if (response.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: response.content });
  }
  return { notes: notes.join("\n").trim(), urls: [...urls] };
}

async function log(
  args: { stage: Stage; ctx?: CallContext },
  model: string,
  usage: Usage,
  mock = false,
) {
  try {
    await store.logLlmCall({
      runId: args.ctx?.runId ?? null,
      userId: args.ctx?.userId ?? null,
      stage: args.stage,
      model: mock ? `mock:${model}` : model,
      inputTokens: usage.input_tokens,
      outputTokens: usage.output_tokens,
      cacheReadTokens: usage.cache_read_input_tokens ?? 0,
      cacheWriteTokens: usage.cache_creation_input_tokens ?? 0,
      webSearches: usage.server_tool_use?.web_search_requests ?? 0,
      costUsd: mock ? 0 : costUsd(model, usage),
    });
  } catch (error) {
    // Logging must never fail a generation.
    console.error("[vidlash] could not log LLM usage", error);
  }
}
