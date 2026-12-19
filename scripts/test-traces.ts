/** Run the real exporter against an intercepted transport. No network or credentials. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mock } from "node:test";
import { beginTrace, closeTraces, renderPhase } from "../lib/server/traces";

async function main() {
  const bodies: string[] = [];
  const token = "fake-test-only-token";
  const project = randomUUID();
  const endpoint = mock.method(globalThis, "fetch", async (url: string, request: RequestInit) => {
    const headers = new Headers(request.headers);
    const target = new URL(url);
    bodies.push(
      JSON.stringify({
        host: target.hostname,
        scoped: target.pathname.includes(project) || headers.get("X-Mastra-Project-Id") === project,
        authorized: headers.get("Authorization") === "Bearer " + token,
        payload: JSON.parse(String(request.body)),
      }),
    );
    return Response.json({ success: true });
  });
  Object.assign(process.env, {
    VIDLASH_TRACE_EXPORT: "",
    MASTRA_PLATFORM_ACCESS_TOKEN: token,
    MASTRA_PROJECT_ID: project,
    MASTRA_PLATFORM_OBSERVABILITY_ENDPOINT: "https://unused.invalid",
  });
  assert.equal(await beginTrace("lesson.generate"), undefined);
  assert.equal(endpoint.mock.callCount(), 0);
  process.env.VIDLASH_TRACE_EXPORT = "mastra";
  const trace = await beginTrace("lesson.generate", {
    seconds: 30,
    revision: false,
    caseId: "Private job title",
  });
  assert(trace);
  for (const stage of [
    "Private question",
    "Recording narration",
    "Animating scene 1 of 5",
    "Animating scene 2 of 5",
    "Checking playback",
  ]) {
    trace.phase(renderPhase(stage));
  }
  trace.finish("completed", { seconds: 29.97, scenes: 5, mode: "generated" });
  trace.finish("failed");
  const failed = await beginTrace("studio.script");
  assert(failed);
  failed.finish("failed");
  const sample = await beginTrace("shorts.evaluate", { caseId: "quiz" });
  assert(sample);
  sample.finish("completed", { flags: 1 });
  await sample.score("diagram-coverage", 0.8);
  await closeTraces();
  endpoint.mock.restore();
  assert(bodies.length >= 2);
  const json = bodies.join("\n");
  for (const body of bodies) {
    const record = JSON.parse(body);
    assert.equal(record.host, "observability.mastra.ai");
    assert(record.scoped && record.authorized);
  }
  assert(!json.includes(token));
  assert.doesNotMatch(json, /Private |unused\.invalid|\/Users\/|node_modules|Animating scene/);
  const spans = bodies.flatMap((b) => JSON.parse(b).payload.spans ?? []);
  const children = spans.filter((s) => s.traceId === trace.id && !s.isRootSpan);
  assert.deepEqual(children.map((s) => s.name).sort(), [
    "vidlash.animate",
    "vidlash.narrate",
    "vidlash.playback",
    "vidlash.write",
  ]);
  assert.equal(spans.filter((s) => s.traceId === trace.id && s.isRootSpan).length, 1);
  assert(spans.some((s) => s.traceId === failed.id && s.errorCount > 0));
  assert.match(json, /diagram-coverage/);
  assert.match(json, /"score":0.8/);
  console.log(
    "PASS Mastra opt-in, stage grouping, failure handling, redaction, scoping and score attachment",
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
