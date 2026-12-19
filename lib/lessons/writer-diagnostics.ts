import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";

// Deliberately closed vocabularies: a provider message, user prompt, model
// response or request identifier must never become a diagnostic field.
export const WRITER_STAGES = [
  "completion", "classification", "authoring", "revision", "explanation", "storyboard", "scene_revision",
  "conceptual_review", "parsing", "fallback",
] as const;
export const WRITER_OUTCOMES = [
  "success", "unavailable", "invalid_request", "http_error", "timeout", "aborted",
  "connection_error", "unknown_error", "clipped", "refused", "paused", "tool_request",
  "incomplete", "empty_response", "invalid_response", "oversized_response",
  "invalid_json", "invalid_schema", "clarification", "editorial_rejected",
  "consistency_rejected", "length_rejected", "fallback", "diagnostics_truncated",
] as const;
export const WRITER_PROVIDERS = ["hosted", "local", "pipeline"] as const;
const FINISH_REASONS = [
  "end_turn", "max_tokens", "stop_sequence", "tool_use", "pause_turn", "refusal",
  "model_context_window_exceeded", "unknown",
] as const;

export type WriterStage = (typeof WRITER_STAGES)[number];
export type WriterOutcome = (typeof WRITER_OUTCOMES)[number];
export type WriterProvider = (typeof WRITER_PROVIDERS)[number];
export type WriterDiagnostic = Readonly<{
  stage: WriterStage;
  provider: WriterProvider;
  outcome: WriterOutcome;
  status?: number;
  finishReason?: (typeof FINISH_REASONS)[number];
  durationMs?: number;
  inputTokens?: number;
  outputTokens?: number;
}>;

// Types document callers' intent; the implementation validates again so a
// provider's unexpected runtime values cannot escape through object spreads.
export type WriterDiagnosticInput = Omit<WriterDiagnostic, "finishReason"> & {
  finishReason?: unknown;
};

export const MAX_WRITER_DIAGNOSTICS = 48;
type Collector = { events: WriterDiagnostic[]; count: number; closed: boolean };
const context = new AsyncLocalStorage<{ collector: Collector; stage?: WriterStage }>();

export async function withWriterDiagnostics<T>(
  events: WriterDiagnostic[],
  run: () => Promise<T>,
): Promise<T> {
  const collector = { events, count: 0, closed: false };
  return context.run({ collector }, async () => {
    try {
      return await run();
    } finally {
      // Detached work must not append after a request/evaluation is complete.
      collector.closed = true;
    }
  });
}

export async function withWriterStage<T>(stage: WriterStage, run: () => Promise<T>): Promise<T> {
  const current = context.getStore();
  if (!current || !WRITER_STAGES.includes(stage)) return run();
  return context.run({ ...current, stage }, run);
}

/** Server-only failure telemetry. Explicit collectors (such as evals) own their sink. */
export async function withWriterFailureDiagnostics<T>(run: () => Promise<T>): Promise<T> {
  if (context.getStore()) return run();
  const events: WriterDiagnostic[] = [];
  try { return await withWriterDiagnostics(events, run); }
  catch (error) {
    if (events.some(event => event.outcome !== "success" && event.outcome !== "clarification")) {
      // Only closed-vocabulary metadata is retained. Never log the error,
      // its cause, request identifiers, input, output or provider headers.
      console.warn(JSON.stringify({ event: "vidlash.writer_failed", diagnostics: events }));
    }
    throw error;
  }
}

function boundedInteger(value: unknown, min: number, max: number) {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max
    ? Math.round(value) : undefined;
}

export function recordWriterDiagnostic(input: WriterDiagnosticInput): void {
  const current = context.getStore();
  if (!current || current.collector.closed) return;
  if (!WRITER_STAGES.includes(input.stage) || !WRITER_PROVIDERS.includes(input.provider) ||
    !WRITER_OUTCOMES.includes(input.outcome)) return;
  const { collector } = current;
  if (collector.count >= MAX_WRITER_DIAGNOSTICS) return;
  const stage = current.stage ?? input.stage;
  if (collector.count === MAX_WRITER_DIAGNOSTICS - 1) {
    collector.events.push(Object.freeze({ stage, provider: "pipeline", outcome: "diagnostics_truncated" }));
  } else {
    const status = boundedInteger(input.status, 100, 599);
    const durationMs = boundedInteger(input.durationMs, 0, 3_600_000);
    const inputTokens = boundedInteger(input.inputTokens, 0, 1_000_000_000);
    const outputTokens = boundedInteger(input.outputTokens, 0, 1_000_000_000);
    const finishReason = input.finishReason === undefined ? undefined
      : FINISH_REASONS.find(reason => reason === input.finishReason) ?? "unknown";
    collector.events.push(Object.freeze({
      stage, provider: input.provider, outcome: input.outcome,
      ...(status === undefined ? {} : { status }),
      ...(finishReason === undefined ? {} : { finishReason }),
      ...(durationMs === undefined ? {} : { durationMs }),
      ...(inputTokens === undefined ? {} : { inputTokens }),
      ...(outputTokens === undefined ? {} : { outputTokens }),
    }));
  }
  collector.count++;
}
