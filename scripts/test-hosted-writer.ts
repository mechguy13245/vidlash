import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mock } from "node:test";
import { BedrockRuntimeClient, InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";
import { completeHostedLesson, hostedWriterAvailable, hostedWriterProvider, withHostedWriterCallLimit } from "../lib/lessons/hosted-writer";
import { bedrockWriterConfig } from "../lib/lessons/bedrock-writer";
import { canGenerate, LessonError, prepareLesson, writeLesson } from "../lib/lessons/author";
import { lessonIssues } from "../lib/lessons/messages";
import { withWriterDiagnostics, withWriterStage, type WriterDiagnostic, type WriterOutcome } from "../lib/lessons/writer-diagnostics";

const variables = [
  "VIDLASH_OFFLINE", "VIDLASH_AI_MOCK", "VIDLASH_AI_LIVE", "VIDLASH_LESSON_MODEL",
  "ANTHROPIC_API_KEY", "ANTHROPIC_BASE_URL", "VIDLASH_CHAT_URL", "VIDLASH_CHAT_MODEL",
  "VIDLASH_MODEL_WRITER", "VIDLASH_MODEL_JUDGE", "VIDLASH_MODEL_ALL",
  "VIDLASH_LESSON_PROVIDER", "VIDLASH_BEDROCK_MODEL_WRITER", "VIDLASH_BEDROCK_MODEL_JUDGE",
  "VIDLASH_LESSON_AI_LIVE", "VIDLASH_LESSON_WRITER_OWNER",
  "AWS_REGION", "AWS_DEFAULT_REGION", "AWS_ENDPOINT_URL", "AWS_ENDPOINT_URL_BEDROCK_RUNTIME",
] as const;
const original = new Map(variables.map(key => [key, process.env[key]]));

function response(text: string, stopReason = "end_turn", content?: unknown[]) {
  return Response.json({
    id: "msg_writer_fixture", type: "message", role: "assistant", model: "fixture-writer",
    content: content ?? [{ type: "text", text }], stop_reason: stopReason, stop_sequence: null,
    usage: { input_tokens: 1, output_tokens: 1 },
  });
}

async function main() {
  Object.assign(process.env, {
    VIDLASH_OFFLINE: "0", VIDLASH_AI_MOCK: "0", VIDLASH_AI_LIVE: "1",
    VIDLASH_LESSON_MODEL: "hosted", ANTHROPIC_API_KEY: "fixture-private-key",
    VIDLASH_LESSON_PROVIDER: "anthropic",
    // A stale endpoint override must not redirect a lesson or its credential.
    ANTHROPIC_BASE_URL: "https://unused.invalid/other-provider",
    VIDLASH_CHAT_URL: "https://unused.invalid/chat", VIDLASH_CHAT_MODEL: "unused",
    VIDLASH_MODEL_WRITER: "fixture-writer", VIDLASH_MODEL_JUDGE: "fixture-judge",
    VIDLASH_MODEL_ALL: "fixture-fallback",
  });
  const replies: Array<Response | Error> = [];
  const requests: Array<{ model: string; max_tokens: number; system: unknown; messages: unknown; stream: boolean }> = [];
  let networkFailure: unknown;
  const network = mock.method(globalThis, "fetch", async (input: string | URL | Request, options?: RequestInit) => {
    try {
      const url = input instanceof Request ? input.url : String(input);
      assert.equal(url, "https://api.anthropic.com/v1/messages");
      const headers = new Headers(input instanceof Request ? input.headers : options?.headers);
      assert.equal(headers.get("authorization"), "Bearer fixture-private-key");
      requests.push(JSON.parse(input instanceof Request ? await input.text() : String(options?.body)));
      const result = replies.shift();
      assert(result, "unexpected network request");
      if (result instanceof Error) throw result;
      return result;
    } catch (error) {
      networkFailure = error;
      throw error;
    }
  });
  try {
    assert(hostedWriterAvailable());
    assert(canGenerate());
    const messages = [
      { role: "system" as const, content: "Keep the task format." },
      { role: "user" as const, content: "A small lesson." },
    ];
    const success: WriterDiagnostic[] = [];
    replies.push(response("A complete answer.", "end_turn", [
      { type: "thinking", thinking: "private provider reasoning", signature: "private signature" },
      { type: "text", text: "A complete answer." },
    ]));
    assert.equal(await withWriterDiagnostics(success, () => withWriterStage("authoring", () =>
      completeHostedLesson(messages))).catch(error => { throw networkFailure ?? error; }), "A complete answer.");
    assert.equal(success.length, 1);
    assert.deepEqual({ ...success[0], durationMs: 0 }, {
      stage: "authoring", provider: "hosted", outcome: "success", status: 200,
      finishReason: "end_turn", inputTokens: 1, outputTokens: 1, durationMs: 0,
    });
    assert.deepEqual(requests.at(-1), {
      model: "fixture-writer", max_tokens: 8192, output_config: { effort: "high" },
      system: [{ type: "text", text: "Keep the task format." }],
      messages: [{ role: "user", content: "A small lesson." }], stream: false,
    });
    replies.push(response("RELATED"));
    const classification: WriterDiagnostic[] = [];
    assert.equal(await withWriterDiagnostics(classification, () => completeHostedLesson(messages, true)), "RELATED");
    assert.equal(classification[0]?.stage, "classification");
    assert.equal(requests.at(-1)?.model, "fixture-judge");
    assert.equal(requests.at(-1)?.max_tokens, 1024);

    const request = { id: randomUUID(), prompt: "A garden gate", duration: 30 as const };
    const parent = await writeLesson({ ...request, notes: "The gate turns.\nThe latch keeps the gate closed." });
    const untouched = structuredClone(parent.scenes[1]);
    const revised = {
      heading: "A fixed hinge",
      narration: "Metal hinges hold one side of the gate in place while the other side swings open.",
      visual: "flow|Fixed hinge|Moving gate",
    };
    replies.push(response(JSON.stringify(revised)));
    const version = await writeLesson({ ...request, prompt: "Explain the first scene more clearly." }, parent);
    assert.equal(version.scenes[0].narration, revised.narration);
    assert.deepEqual(version.scenes[1], untouched);
    assert.equal(version.title, parent.title);

    for (const [key, disabled] of [
      ["VIDLASH_OFFLINE", "1"], ["VIDLASH_AI_MOCK", "1"], ["VIDLASH_AI_LIVE", "0"],
      ["VIDLASH_LESSON_MODEL", "off"], ["ANTHROPIC_API_KEY", "  "],
    ] as const) {
      const current = process.env[key];
      const calls = network.mock.callCount();
      process.env[key] = disabled;
      assert(!hostedWriterAvailable(), key);
      const unavailable: WriterDiagnostic[] = [];
      await assert.rejects(withWriterDiagnostics(unavailable, () => completeHostedLesson(messages)), /unavailable/);
      assert.equal(unavailable[0]?.outcome, "unavailable");
      assert.equal(network.mock.callCount(), calls, key + " must block remote inference");
      process.env[key] = current;
    }
    const callsBeforeOffline = network.mock.callCount();
    process.env.VIDLASH_OFFLINE = "1";
    process.env.VIDLASH_LESSON_MODEL = "off";
    assert(!canGenerate());
    const prepared = await writeLesson({ ...request, prompt: "What makes bread rise?" });
    assert.equal(prepared.mode, "sample");
    await assert.rejects(writeLesson({ ...request, prompt: "Explain the orbital mechanics of a binary asteroid." }), LessonError);
    assert.equal(network.mock.callCount(), callsBeforeOffline);
    process.env.VIDLASH_OFFLINE = "0";
    process.env.VIDLASH_LESSON_MODEL = "hosted";

    const failures: Array<[Response | Error, WriterOutcome, number?]> = [
      [response("Partial content", "max_tokens"), "clipped", 200],
      [response("Cannot answer", "refusal"), "refused", 200],
      [response("Continue", "pause_turn"), "paused", 200],
      [response("Tool call", "tool_use"), "tool_request", 200],
      [response("Long context", "model_context_window_exceeded"), "clipped", 200],
      [response("private output", "private provider finish reason"), "incomplete", 200],
      [response("private output", "constructor"), "incomplete", 200],
      [response(""), "empty_response", 200], [response(" "), "empty_response", 200],
      [response("x".repeat(32_769)), "oversized_response", 200],
      [response("", "end_turn", [{ type: "tool_use", id: "fixture", name: "unexpected", input: {} }]), "invalid_response", 200],
      [response("", "end_turn", [{ type: "text", text: "Some text" }, { type: "tool_use", id: "fixture", name: "unexpected", input: {} }]), "invalid_response", 200],
      [response("", "end_turn", [{ type: "text", text: { private: "provider details" } }]), "invalid_response", 200],
      [Response.json({ stop_reason: "end_turn", content: "private provider details" }), "invalid_response", 200],
      [new Response('{"private provider details":', { headers: { "content-type": "application/json" } }), "invalid_response", 200],
      [new DOMException("private provider details", "AbortError"), "timeout"],
      [new TypeError("private provider details"), "connection_error"],
      [Response.json({ error: { type: "rate_limit_error", message: "private provider details" } }, { status: 429 }), "http_error", 429],
      [Response.json({ error: { type: "api_error", message: "private provider details" } }, { status: 503 }), "http_error", 503],
      [Response.json({ error: { type: "api_error", message: "private provider details" } }, { status: 504 }), "timeout", 504],
    ];
    for (const [invalid, outcome, status] of failures) {
      const calls = network.mock.callCount();
      const events: WriterDiagnostic[] = [];
      replies.push(invalid);
      await assert.rejects(withWriterDiagnostics(events, () => completeHostedLesson(messages)), {
        message: "Hosted lesson writing failed.",
      });
      assert.equal(network.mock.callCount(), calls + 1, "worker owns retries, SDK must call once");
      assert.equal(events.length, 1, "one completion should have one diagnostic outcome");
      assert.equal(events[0].outcome, outcome);
      assert.equal(events[0].status, status);
      assert(!JSON.stringify(events).includes("private"));
    }
    const callsBeforeInvalid = network.mock.callCount();
    const invalidRequest: WriterDiagnostic[] = [];
    await assert.rejects(withWriterDiagnostics(invalidRequest, () =>
      completeHostedLesson([{ role: "system", content: "No user request" }])), /Invalid lesson/);
    assert.equal(invalidRequest[0]?.outcome, "invalid_request");
    await assert.rejects(completeHostedLesson([{ role: "user", content: "x".repeat(64_001) }]), /Invalid lesson/);
    assert.equal(network.mock.callCount(), callsBeforeInvalid);

    replies.push(Response.json({ error: { type: "authentication_error", message: "fixture-private-key" } }, { status: 401 }));
    await assert.rejects(
      writeLesson({ ...request, prompt: "Explain the first scene more clearly." }, parent),
      error => error instanceof LessonError && error.status === 503 && error.message === lessonIssues.writing && !error.cause,
    );
    assert.equal(replies.length, 0);
    assert(!JSON.stringify(success).includes("private"));
    console.log("PASS hosted writer SDK requests, model routing, single-scene revision, guarded availability, offline isolation, bounded responses and sanitized failure diagnostics.");

    process.env.VIDLASH_AI_LIVE = "0";
    process.env.VIDLASH_LESSON_AI_LIVE = "1";
    process.env.VIDLASH_LESSON_WRITER_OWNER = "fixture-owner";
    assert(hostedWriterAvailable());
    for (const prompt of ["How vaccines work in a human body", "What is Stoicism?"]) {
      const request = { id: randomUUID(), prompt, duration: 30 as const };
      assert.equal(prepareLesson(request, undefined, "fixture-owner"), undefined);
      assert.throws(() => prepareLesson(request, undefined, "other-owner"), { message: lessonIssues.unavailable });
    }
    const before = requests.length;
    replies.push(response("Budgeted answer."));
    await withHostedWriterCallLimit(1, async () => {
      assert.equal(await completeHostedLesson(messages), "Budgeted answer.");
      await assert.rejects(completeHostedLesson(messages), /request limit/);
    });
    assert.equal(requests.length, before + 1);
    delete process.env.VIDLASH_LESSON_AI_LIVE;
    delete process.env.VIDLASH_LESSON_WRITER_OWNER;
    process.env.VIDLASH_AI_LIVE = "1";
    console.log("PASS account-scoped Creator eligibility and bounded Anthropic calls");

    // No real credentials or network are used. Bedrock must win even when a
    // valid-looking direct key and stale endpoint overrides are present.
    const directCalls = network.mock.callCount();
    const bedrockRequests: Array<{ model: string; body: Record<string, unknown> }> = [];
    const bedrockReplies: Array<Uint8Array | Error> = [];
    const sdk = mock.method(BedrockRuntimeClient.prototype, "send", async function (
      this: BedrockRuntimeClient, command: unknown, options: unknown,
    ) {
      assert(command instanceof InvokeModelCommand);
      assert.equal(await this.config.maxAttempts(), 1);
      assert.equal(await this.config.region(), "us-east-1");
      assert.equal(this.config.ignoreConfiguredEndpointUrls, true);
      const endpoint = await this.config.endpoint!();
      assert.equal(endpoint.protocol, "https:");
      assert.equal(endpoint.hostname, "bedrock-runtime.us-east-1.amazonaws.com");
      const signal = (options as { abortSignal: AbortSignal }).abortSignal;
      assert(signal instanceof AbortSignal && !signal.aborted);
      assert.equal(command.input.contentType, "application/json");
      const body = JSON.parse(String(command.input.body));
      assert.equal(body.anthropic_version, "bedrock-2023-05-31");
      assert(!("model" in body));
      assert(!JSON.stringify(body).includes("fixture-private-key"));
      bedrockRequests.push({ model: command.input.modelId!, body });
      const reply = bedrockReplies.shift();
      assert(reply, "unexpected Bedrock request");
      if (reply instanceof Error) throw reply;
      return { body: reply, contentType: "application/json", $metadata: { httpStatusCode: 200 } };
    });
    const encoded = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
    const answer = (text: string, reason = "end_turn") => encoded({
      content: [{ type: "text", text }], stop_reason: reason,
      usage: { input_tokens: 4, output_tokens: 3 },
    });
    try {
      Object.assign(process.env, {
        VIDLASH_LESSON_PROVIDER: "bedrock", AWS_REGION: "us-east-1",
        VIDLASH_BEDROCK_MODEL_WRITER: "us.anthropic.claude-opus-5-5",
        VIDLASH_BEDROCK_MODEL_JUDGE: "us.anthropic.claude-sonnet-5-5",
        AWS_ENDPOINT_URL: "https://unused.invalid/aws",
        AWS_ENDPOINT_URL_BEDROCK_RUNTIME: "https://unused.invalid/runtime",
      });
      assert.equal(hostedWriterProvider(), "bedrock");
      assert.deepEqual(bedrockWriterConfig(), {
        region: "us-east-1", writerModel: "us.anthropic.claude-opus-5-5", judgeModel: "us.anthropic.claude-sonnet-5-5",
      });
      assert(hostedWriterAvailable());
      const events: WriterDiagnostic[] = [];
      bedrockReplies.push(answer("A Bedrock answer."));
      assert.equal(await withWriterDiagnostics(events, () => completeHostedLesson(messages)), "A Bedrock answer.");
      assert.equal(events[0].outcome, "success");
      assert.equal(events[0].inputTokens, 4);
      assert.equal(events[0].outputTokens, 3);
      assert.equal(bedrockRequests.at(-1)?.model, "us.anthropic.claude-opus-5-5");
      assert.equal(bedrockRequests.at(-1)?.body.max_tokens, 8192);
      assert.deepEqual(bedrockRequests.at(-1)?.body.output_config, { effort: "high" });
      bedrockReplies.push(answer("RELATED"));
      assert.equal(await completeHostedLesson(messages, true), "RELATED");
      assert.equal(bedrockRequests.at(-1)?.model, "us.anthropic.claude-sonnet-5-5");
      assert.equal(bedrockRequests.at(-1)?.body.max_tokens, 1024);

      for (const [key, invalid] of [
        ["VIDLASH_OFFLINE", "1"], ["VIDLASH_AI_MOCK", "1"], ["VIDLASH_AI_LIVE", "0"],
        ["VIDLASH_LESSON_MODEL", "off"], ["VIDLASH_LESSON_PROVIDER", "unrecognized"],
        ["AWS_REGION", "https://unused.invalid"], ["VIDLASH_BEDROCK_MODEL_WRITER", ""],
        ["VIDLASH_BEDROCK_MODEL_JUDGE", "claude-sonnet-5-5"],
      ] as const) {
        const previous = process.env[key], count = sdk.mock.callCount();
        process.env[key] = invalid;
        assert(!hostedWriterAvailable(), key);
        await assert.rejects(completeHostedLesson(messages), /unavailable/);
        if (key === "VIDLASH_BEDROCK_MODEL_WRITER") {
          assert(!canGenerate(), "explicit Bedrock must not advertise the installed local model as available");
          await assert.rejects(writeLesson({ ...request, prompt: "Explain the first scene more clearly." }, parent), LessonError);
        }
        assert.equal(sdk.mock.callCount(), count);
        process.env[key] = previous;
      }

      const denied = Object.assign(new Error("private account and credential details"), {
        name: "AccessDeniedException", $metadata: { httpStatusCode: 403, requestId: "private-id" },
      });
      const credentials = Object.assign(new Error("private credential details"), { name: "CredentialsProviderError" });
      const timeout = Object.assign(new Error("private timeout details"), { name: "TimeoutError" });
      const bedrockFailures: Array<[Uint8Array | Error, WriterOutcome, number?]> = [
        [denied, "http_error", 403], [credentials, "unavailable"], [timeout, "timeout"],
        [answer("partial", "max_tokens"), "clipped", 200], [answer("", "end_turn"), "empty_response", 200],
        [encoded({ stop_reason: "end_turn", content: "invalid" }), "invalid_response", 200],
        [new TextEncoder().encode("{invalid"), "invalid_response", 200],
        [encoded(null), "invalid_response", 200], [new Uint8Array([0xff]), "invalid_response", 200],
        [new Uint8Array(1_048_577), "invalid_response", 200],
      ];
      for (const [reply, outcome, status] of bedrockFailures) {
        const count = sdk.mock.callCount(), diagnostics: WriterDiagnostic[] = [];
        bedrockReplies.push(reply);
        await assert.rejects(withWriterDiagnostics(diagnostics, () => completeHostedLesson(messages)), {
          message: "Hosted lesson writing failed.",
        });
        assert.equal(sdk.mock.callCount(), count + 1);
        assert.equal(diagnostics.length, 1);
        assert.equal(diagnostics[0].outcome, outcome);
        assert.equal(diagnostics[0].status, status);
        assert(!JSON.stringify(diagnostics).includes("private"));
      }
      assert.equal(network.mock.callCount(), directCalls, "Bedrock must never use or fall back to the direct API");
      assert.equal(bedrockReplies.length, 0);
      console.log("PASS Bedrock explicit model/region selection, AWS-only endpoint, bounded SDK calls, offline/configuration guards, shared completion validation and no direct-API fallback.");
    } finally {
      sdk.mock.restore();
    }
  } finally {
    network.mock.restore();
    for (const [key, value] of original) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
