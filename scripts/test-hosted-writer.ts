import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mock } from "node:test";
import { completeHostedLesson, hostedWriterAvailable } from "../lib/lessons/hosted-writer";
import { canGenerate, LessonError, writeLesson } from "../lib/lessons/author";
import { lessonIssues } from "../lib/lessons/messages";

const variables = [
  "VIDLASH_OFFLINE", "VIDLASH_AI_MOCK", "VIDLASH_AI_LIVE", "VIDLASH_LESSON_MODEL",
  "ANTHROPIC_API_KEY", "ANTHROPIC_BASE_URL", "VIDLASH_CHAT_URL", "VIDLASH_CHAT_MODEL",
  "VIDLASH_MODEL_WRITER", "VIDLASH_MODEL_JUDGE", "VIDLASH_MODEL_ALL",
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
    replies.push(response("A complete answer."));
    assert.equal(await completeHostedLesson(messages).catch(error => { throw networkFailure ?? error; }), "A complete answer.");
    assert.deepEqual(requests.at(-1), {
      model: "fixture-writer", max_tokens: 4096, output_config: { effort: "high" },
      system: [{ type: "text", text: "Keep the task format." }],
      messages: [{ role: "user", content: "A small lesson." }], stream: false,
    });
    replies.push(response("RELATED"));
    assert.equal(await completeHostedLesson(messages, true), "RELATED");
    assert.equal(requests.at(-1)?.model, "fixture-judge");
    assert.equal(requests.at(-1)?.max_tokens, 512);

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
      await assert.rejects(completeHostedLesson(messages), /unavailable/);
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

    for (const invalid of [
      response("Partial content", "max_tokens"), response("Cannot answer", "refusal"),
      response("Continue", "pause_turn"), response(""), response(" "), response("x".repeat(32_769)),
      response("", "end_turn", [{ type: "tool_use", id: "fixture", name: "unexpected", input: {} }]),
      new DOMException("private provider details", "AbortError"),
      Response.json({ error: { type: "rate_limit_error", message: "private provider details" } }, { status: 429 }),
      Response.json({ error: { type: "api_error", message: "private provider details" } }, { status: 503 }),
    ]) {
      const calls = network.mock.callCount();
      replies.push(invalid);
      await assert.rejects(completeHostedLesson(messages), {
        message: "Hosted lesson writing failed.",
      });
      assert.equal(network.mock.callCount(), calls + 1, "worker owns retries, SDK must call once");
    }
    const callsBeforeInvalid = network.mock.callCount();
    await assert.rejects(completeHostedLesson([{ role: "system", content: "No user request" }]), /Invalid lesson/);
    await assert.rejects(completeHostedLesson([{ role: "user", content: "x".repeat(64_001) }]), /Invalid lesson/);
    assert.equal(network.mock.callCount(), callsBeforeInvalid);

    replies.push(Response.json({ error: { type: "authentication_error", message: "fixture-private-key" } }, { status: 401 }));
    await assert.rejects(
      writeLesson({ ...request, prompt: "Explain the first scene more clearly." }, parent),
      error => error instanceof LessonError && error.status === 503 && error.message === lessonIssues.writing && !error.cause,
    );
    assert.equal(replies.length, 0);
    console.log("PASS hosted writer SDK requests, model routing, single-scene revision, guarded availability, offline isolation, bounded responses and sanitized provider failures.");
  } finally {
    network.mock.restore();
    for (const [key, value] of original) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
