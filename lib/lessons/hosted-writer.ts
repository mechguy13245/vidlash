import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { modelFor } from "../ai/models";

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
  if (!hostedWriterAvailable()) throw new Error("Hosted lesson writing is unavailable.");
  if (!messages.length || messages.length > 16 ||
    messages.reduce((size, message) => size + message.content.length, 0) > 64_000 ||
    !messages.some(message => message.role === "user" && message.content.trim()))
    throw new Error("Invalid lesson writing request.");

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
  try {
    const response = await client.messages.create({
      model,
      max_tokens: classify ? 512 : 4096,
      output_config: { effort },
      system: messages.filter(message => message.role === "system")
        .map(message => ({ type: "text" as const, text: message.content })),
      messages: messages.filter(message => message.role === "user")
        .map(message => ({ role: "user" as const, content: message.content })),
      stream: false,
    });
    // A partial JSON/storyboard must not become a completed lesson. Refusals,
    // tool requests and paused responses also need the normal safe failure.
    if (response.stop_reason !== "end_turn") throw new Error("Incomplete lesson response.");
    const text = response.content.filter(block => block.type === "text")
      .map(block => block.text).join("\n").trim();
    if (!text || text.length > 32_768) throw new Error("Invalid lesson response.");
    return text;
  } catch {
    // Provider errors may contain request data, credentials or account details.
    // Do not expose them through the job payload, logs or serialized causes.
    throw new Error("Hosted lesson writing failed.");
  }
}
