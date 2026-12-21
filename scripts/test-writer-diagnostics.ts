import assert from "node:assert/strict";
import { mock } from "node:test";
import {
  MAX_WRITER_DIAGNOSTICS, recordWriterDiagnostic, withWriterDiagnostics, withWriterFailureDiagnostics, withWriterStage,
  type WriterDiagnostic, type WriterDiagnosticInput,
} from "../lib/lessons/writer-diagnostics";

const ordinary = { stage: "parsing", provider: "pipeline", outcome: "success" } as const;

async function main() {
  const first: WriterDiagnostic[] = [], second: WriterDiagnostic[] = [];
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await Promise.all([
    withWriterDiagnostics(first, async () => {
      await gate;
      await withWriterStage("conceptual_review", async () => {
        await Promise.resolve();
        recordWriterDiagnostic(ordinary);
      });
      recordWriterDiagnostic({ ...ordinary, outcome: "invalid_json" });
      return "unchanged return";
    }).then(value => assert.equal(value, "unchanged return")),
    withWriterDiagnostics(second, async () => {
      recordWriterDiagnostic({ ...ordinary, stage: "revision", outcome: "invalid_schema" });
      release();
      await Promise.resolve();
      recordWriterDiagnostic({ ...ordinary, stage: "fallback", outcome: "fallback" });
    }),
  ]);
  assert.deepEqual(first.map(event => [event.stage, event.outcome]), [
    ["conceptual_review", "success"], ["parsing", "invalid_json"],
  ]);
  assert.deepEqual(second.map(event => [event.stage, event.outcome]), [
    ["revision", "invalid_schema"], ["fallback", "fallback"],
  ]);
  const expected = new Error("private application detail");
  const failed: WriterDiagnostic[] = [];
  await assert.rejects(withWriterDiagnostics(failed, async () => {
    recordWriterDiagnostic({ ...ordinary, outcome: "invalid_schema" });
    throw expected;
  }), error => error === expected);
  assert.equal(failed[0]?.outcome, "invalid_schema");

  const sanitized: WriterDiagnostic[] = [];
  await withWriterDiagnostics(sanitized, async () => {
    recordWriterDiagnostic({
      ...ordinary, status: 200, durationMs: 8.7, inputTokens: Infinity, outputTokens: -1,
      finishReason: "private output", prompt: "private prompt", key: "private key", cause: expected,
    } as unknown as WriterDiagnosticInput);
    recordWriterDiagnostic({ ...ordinary, stage: "private stage" } as unknown as WriterDiagnosticInput);
    recordWriterDiagnostic({ ...ordinary, outcome: "private error" } as unknown as WriterDiagnosticInput);
    recordWriterDiagnostic({ ...ordinary, provider: "private provider" } as unknown as WriterDiagnosticInput);
    recordWriterDiagnostic({ ...ordinary, status: 999, durationMs: -1, inputTokens: NaN, outputTokens: 1e10 });
  });
  assert.deepEqual(sanitized, [
    { ...ordinary, status: 200, finishReason: "unknown", durationMs: 9 }, ordinary,
  ]);
  assert(sanitized.every(Object.isFrozen));
  assert(!JSON.stringify(sanitized).includes("private"));

  const bounded: WriterDiagnostic[] = [];
  await withWriterDiagnostics(bounded, async () => {
    for (let i = 0; i < MAX_WRITER_DIAGNOSTICS + 100; i++) recordWriterDiagnostic(ordinary);
  });
  assert.equal(bounded.length, MAX_WRITER_DIAGNOSTICS);
  assert.equal(bounded.at(-1)?.outcome, "diagnostics_truncated");

  const closed: WriterDiagnostic[] = [];
  let finishDetached!: () => void, detached!: Promise<void>;
  await withWriterDiagnostics(closed, async () => {
    detached = new Promise<void>(resolve => { finishDetached = resolve; })
      .then(() => recordWriterDiagnostic(ordinary));
    recordWriterDiagnostic(ordinary);
  });
  finishDetached();
  await detached;
  recordWriterDiagnostic(ordinary);
  assert.equal(closed.length, 1, "late or unscoped work does not mutate a completed request's diagnostics");
  const logged: string[] = [];
  const sink = mock.method(console, "warn", (value: string) => { logged.push(value); });
  try {
    await assert.rejects(withWriterFailureDiagnostics(async () => {
      recordWriterDiagnostic({ ...ordinary, outcome: "invalid_schema", prompt: "private prompt" } as WriterDiagnosticInput);
      throw expected;
    }), error => error === expected);
    assert.equal(logged.length, 1);
    assert.deepEqual(JSON.parse(logged[0]), { event: "vidlash.writer_failed", diagnostics: [{ ...ordinary, outcome: "invalid_schema" }] });
    assert(!logged[0].includes("private"));
    const explicit: WriterDiagnostic[] = [];
    await assert.rejects(withWriterDiagnostics(explicit, () => withWriterFailureDiagnostics(async () => {
      recordWriterDiagnostic({ ...ordinary, outcome: "invalid_schema" });
      throw expected;
    })), error => error === expected);
    assert.equal(explicit.length, 1);
    assert.equal(logged.length, 1, "explicit collectors keep ownership of their sink");
    await withWriterFailureDiagnostics(async () => { recordWriterDiagnostic(ordinary); });
    assert.equal(logged.length, 1, "normal success does not produce failure telemetry");
  } finally { sink.mock.restore(); }
  console.log("PASS writer diagnostics: async isolation, stage scoping, return/throw preservation, field sanitization, bounded capture and closed scopes.");
}

main().catch(error => { console.error(error); process.exitCode = 1; });
