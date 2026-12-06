import "server-only";

/**
 * Model routing for the script pipeline (docs/ai-script-storyboard-agent-research.md
 * "Model choice and cost per video"). Override any stage with an env var, e.g.
 * VIDLASH_MODEL_WRITER=claude-sonnet-5-5 for the cheaper all-Sonnet setup.
 */
export type ModelId = "claude-opus-5-5" | "claude-sonnet-5-5" | "claude-haiku-5-5" | (string & {});
export type Effort = "low" | "medium" | "high" | "xhigh" | "max";

export type Stage =
  | "grounding"
  | "angles"
  | "hooks"
  | "judge"
  | "writer"
  | "critic"
  | "verifier"
  | "storyboard"
  | "sceneRewrite";

const DEFAULTS: Record<Stage, { model: ModelId; effort: Effort }> = {
  grounding: { model: "claude-sonnet-5-5", effort: "medium" },
  angles: { model: "claude-sonnet-5-5", effort: "low" },
  hooks: { model: "claude-sonnet-5-5", effort: "medium" },
  judge: { model: "claude-sonnet-5-5", effort: "low" },
  writer: { model: "claude-opus-5-5", effort: "high" },
  critic: { model: "claude-opus-5-5", effort: "medium" },
  verifier: { model: "claude-sonnet-5-5", effort: "low" },
  storyboard: { model: "claude-sonnet-5-5", effort: "medium" },
  sceneRewrite: { model: "claude-sonnet-5-5", effort: "medium" },
};

export function modelFor(stage: Stage) {
  const env = process.env[`VIDLASH_MODEL_${stage.replace(/[A-Z]/g, (c) => `_${c}`).toUpperCase()}`];
  return { ...DEFAULTS[stage], ...(env ? { model: env } : {}) };
}

/** USD per million tokens: [input, output, cache read, cache write (5 min)]. */
const PRICES: Record<string, [number, number, number, number]> = {
  "claude-opus-5-5": [4, 20, 0.2, 5],
  "claude-sonnet-5-5": [2, 10, 0.1, 2.5],
  "claude-haiku-5-5": [0.1, 0.5, 0.01, 0.125],
  "claude-fable-5-2": [8, 40, 0.2, 10],
};

export type Usage = {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
  server_tool_use?: { web_search_requests?: number | null } | null;
};

export function costUsd(model: string, usage: Usage) {
  const p = PRICES[model];
  if (!p) return 0;
  const searches = usage.server_tool_use?.web_search_requests ?? 0;
  return (
    (usage.input_tokens * p[0] +
      usage.output_tokens * p[1] +
      (usage.cache_read_input_tokens ?? 0) * p[2] +
      (usage.cache_creation_input_tokens ?? 0) * p[3]) /
      1_000_000 +
    searches * 0.01
  );
}
