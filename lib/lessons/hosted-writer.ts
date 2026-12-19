import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { modelFor } from "../ai/models";
import { recordWriterDiagnostic, type WriterDiagnosticInput, type WriterOutcome } from "./writer-diagnostics";

export type LessonMessage = { role: "system" | "user"; content: string };

// A configured key alone must never turn offline or mock work into a paid call.
// Use the same explicit live-inference switch as the connected Studio writer.
export function hostedWriterAvailable() {
  return process.env.VIDLASH_OFFLINE !== "1" &&
    process.env.VIDLASH_AI_MOCK !== "1" &&
    process.env.VIDLASH_AI_LIVE === "1" &&
    process.env.VIDLASH_LESSON_MODEL !== "off" &&
    !!process.env.ANTHROPIC_API_KEY?.trim();
}

export async function completeHostedLesson(messages: LessonMessage[], classify = false) {
  const started = performance.now();
  const stage = classify ? "classification" : "completion";
  const record = (outcome: WriterOutcome, metadata: Partial<WriterDiagnosticInput> = {}) =>
    recordWriterDiagnostic({ ...metadata, stage, provider: "hosted", outcome, durationMs: performance.now() - started });
  if (!hostedWriterAvailable()) {
    record("unavailable");
    throw new Error("Hosted lesson writing is unavailable.");
  }
  if (!messages.length || messages.length > 16 ||
    messages.reduce((size, message) => size + message.content.length, 0) > 64_000 ||
    !messages.some(message => message.role === "user" && message.content.trim())) {
    record("invalid_request");
    throw new Error("Invalid lesson writing request.");
  }

  const { model, effort } = modelFor(classify ? "judge" : "writer");
  const client = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY!.trim(),
    baseURL: "https://api.anthropic.com",
    // A lesson makes at most four completion calls. Keep the entire writing
    // step within the hosted worker's time budget; retries belong to the job.
    timeout: 60_000,
    maxRetries: 0,
    logLevel: "off",
  });
  let recorded = false;
  let status: number | undefined;
  try {
    const pending = client.messages.create({
      model,
      // High-effort writing shares its output budget with reasoning. Observed
      // complete 60-second lessons clipped at 4096; retain the time/call limits
      // and strict end_turn check while allowing room for a complete answer.
      max_tokens: classify ? 512 : 8192,
      output_config: { effort },
      system: messages.filter(message => message.role === "system")
        .map(message => ({ type: "text" as const, text: message.content })),
      messages: messages.filter(message => message.role === "user")
        .map(message => ({ role: "user" as const, content: message.content })),
      stream: false,
    });
    // Keep the status even if parsing a successful HTTP response fails. The
    // official SDK reuses this request/body when the promise is awaited below.
    const http = await pending.asResponse();
    status = http.status;
    const response = await pending;
    const metadata: Partial<WriterDiagnosticInput> = {
      status, finishReason: response?.stop_reason,
      inputTokens: response?.usage?.input_tokens, outputTokens: response?.usage?.output_tokens,
    };
    const fail = (outcome: WriterOutcome): never => {
      record(outcome, metadata);
      recorded = true;
      throw new Error("Hosted lesson writing failed.");
    };
    // A partial JSON/storyboard must not become a completed lesson. Refusals,
    // tool requests and paused responses also need the normal safe failure.
    if (response?.stop_reason !== "end_turn") {
      const outcomes: Record<string, WriterOutcome> = {
        max_tokens: "clipped", model_context_window_exceeded: "clipped", refusal: "refused",
        pause_turn: "paused", tool_use: "tool_request",
      };
      const reason = response?.stop_reason;
      fail(typeof reason === "string" && Object.hasOwn(outcomes, reason) ? outcomes[reason] : "incomplete");
    }
    if (!Array.isArray(response.content) || response.content.some(block =>
      !block || !["text", "thinking", "redacted_thinking"].includes(block.type) ||
      (block.type === "text" && typeof block.text !== "string"))) fail("invalid_response");
    const text = response.content.filter(block => block.type === "text")
      .map(block => block.text).join("\n").trim();
    if (!text) fail("empty_response");
    if (text.length > 32_768) fail("oversized_response");
    record("success", metadata);
    return text;
  } catch (error) {
    if (!recorded) {
      let outcome: WriterOutcome = "unknown_error";
      if (error instanceof Anthropic.APIConnectionTimeoutError) outcome = "timeout";
      else if (error instanceof Anthropic.APIUserAbortError) outcome = "aborted";
      else if (error instanceof Anthropic.APIConnectionError) outcome = "connection_error";
      else if (error instanceof Anthropic.APIError) {
        status = error.status;
        outcome = status === 408 || status === 504 ? "timeout" : "http_error";
      } else if (error instanceof SyntaxError) outcome = "invalid_response";
      record(outcome, { status });
    }
    // Provider errors may contain request data, credentials or account details.
    // Do not expose them through the job payload, logs or serialized causes.
    throw new Error("Hosted lesson writing failed.");
  }
}
