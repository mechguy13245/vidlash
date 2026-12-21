import "server-only";
import { BedrockRuntimeClient, InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";
import type Anthropic from "@anthropic-ai/sdk";
import type { WriterOutcome } from "./writer-diagnostics";

export type BedrockWriterConfig = { region: string; writerModel: string; judgeModel: string };

/** No guessed model, region or alternate provider when Bedrock is selected. */
export function bedrockWriterConfig(): BedrockWriterConfig | null {
  const region = (process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION)?.trim();
  const writerModel = process.env.VIDLASH_BEDROCK_MODEL_WRITER?.trim();
  const judgeModel = process.env.VIDLASH_BEDROCK_MODEL_JUDGE?.trim();
  // Accept public Anthropic model/inference-profile IDs. Account-specific ARNs
  // are deliberately excluded from evaluation manifests and diagnostics.
  const modelId = /^(?:(?:us|eu|apac|global)\.)?anthropic\.claude-[a-z0-9][a-z0-9.:-]{0,180}$/;
  if (!region || !/^[a-z]{2}(?:-gov)?-[a-z]+-\d+$/.test(region) ||
    !writerModel || !modelId.test(writerModel) || !judgeModel || !modelId.test(judgeModel)) return null;
  return { region, writerModel, judgeModel };
}

export class BedrockWriterError extends Error {
  constructor(readonly outcome: WriterOutcome, readonly status?: number) {
    super("Bedrock lesson writing failed.");
    this.name = "BedrockWriterError";
  }
}

/** Uses only the AWS SDK credential chain; never reads an Anthropic API key. */
export async function invokeBedrockLesson(
  request: Anthropic.MessageCreateParamsNonStreaming,
  classify: boolean,
): Promise<{ response: Anthropic.Message; status?: number }> {
  const config = bedrockWriterConfig();
  if (!config) throw new BedrockWriterError("unavailable");
  const domain = config.region.startsWith("cn-") ? "amazonaws.com.cn" : "amazonaws.com";
  const client = new BedrockRuntimeClient({
    region: config.region,
    endpoint: `https://bedrock-runtime.${config.region}.${domain}`,
    ignoreConfiguredEndpointUrls: true,
    maxAttempts: 1,
    // Suppress SDK/account details; the caller records only closed diagnostics.
    logger: { trace() {}, debug() {}, info() {}, warn() {}, error() {} },
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60_000);
  timer.unref();
  let status: number | undefined;
  try {
    const result = await client.send(new InvokeModelCommand({
      modelId: classify ? config.judgeModel : config.writerModel,
      contentType: "application/json",
      accept: "application/json",
      body: JSON.stringify({
        anthropic_version: "bedrock-2023-05-31",
        max_tokens: request.max_tokens,
        output_config: request.output_config,
        system: request.system,
        messages: request.messages,
      }),
    }), { abortSignal: controller.signal });
    status = result.$metadata.httpStatusCode;
    if (!(result.body instanceof Uint8Array) || result.body.byteLength === 0 || result.body.byteLength > 1_048_576) {
      throw new BedrockWriterError("invalid_response", status);
    }
    const response: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(result.body));
    if (!response || typeof response !== "object" || Array.isArray(response)) {
      throw new BedrockWriterError("invalid_response", status);
    }
    // The shared hosted response checks validate finish reason, block types,
    // visible text and usage before a draft can be accepted.
    return { response: response as Anthropic.Message, status };
  } catch (error) {
    if (error instanceof BedrockWriterError) throw error;
    let outcome: WriterOutcome = "unknown_error";
    if (controller.signal.aborted) outcome = "timeout";
    else if (error instanceof SyntaxError || error instanceof TypeError && error.message.includes("encoded data")) outcome = "invalid_response";
    else if (error && typeof error === "object") {
      const name = "name" in error && typeof error.name === "string" ? error.name : "";
      const metadata = "$metadata" in error ? error.$metadata : null;
      const http = metadata && typeof metadata === "object" && "httpStatusCode" in metadata ? metadata.httpStatusCode : undefined;
      if (typeof http === "number" && Number.isInteger(http) && http >= 100 && http <= 599) status = http;
      if (["TimeoutError", "RequestTimeout", "ModelTimeoutException"].includes(name) || status === 408 || status === 504) outcome = "timeout";
      else if (name === "AbortError") outcome = "aborted";
      else if (status) outcome = "http_error";
      else if (name === "CredentialsProviderError" || name === "TokenProviderError") outcome = "unavailable";
      else if (["NetworkingError", "SocketError"].includes(name)) outcome = "connection_error";
    }
    // Never retain the original message, request, account identifiers or cause.
    throw new BedrockWriterError(outcome, status);
  } finally {
    clearTimeout(timer);
    client.destroy();
  }
}
