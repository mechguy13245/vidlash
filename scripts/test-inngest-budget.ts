import assert from "node:assert/strict";
import { mock } from "node:test";
import { budget, readUsage } from "../lib/inngest/usage";
import { hasGenerationCapacity } from "../lib/inngest/capacity";

async function main() {
  const start = Date.UTC(2027, 0, 1);
  const end = Date.UTC(2027, 1, 1);
  const sample = { used: 0, limit: 50_000, start, end };
  assert.equal(budget(sample, start).reserve, 10_416 + 2_500);
  assert.equal(budget(sample, end - 1).reserve, 2_505);
  for (const [used, level] of [[24999, 0], [25000, 50], [35000, 70], [42500, 85], [50004, 100]]) {
    assert.equal(budget({ ...sample, used }, start).level, level);
  }
  assert(!budget({ ...sample, used: 37_083 }, start).blocked);
  assert(budget({ ...sample, used: 37_084 }, start).blocked);
  assert(!budget({ ...sample, used: 37_084 }, end - 1).blocked);

  Object.assign(process.env, { VERCEL_ENV: "production", VIDLASH_OFFLINE: "0", INNGEST_SIGNING_KEY: "fixture" });
  let now = start, used = 123, unavailable = false;
  const time = mock.method(Date, "now", () => now);
  const network = mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    assert.equal(url, "https://api.inngest.com/v2/account/usage");
    assert.equal(options.redirect, "error");
    assert.equal(options.method ?? "GET", "GET");
    if (unavailable) return new Response(null, { status: 503 });
    return Response.json({ data: {
      executions: String(used), executionCap: { limit: "50000" },
      periodStart: new Date(start).toISOString(), periodEnd: new Date(end).toISOString(),
    } });
  });
  try {
    assert((await Promise.all(Array.from({ length: 12 }, hasGenerationCapacity))).every(Boolean));
    assert.equal(network.mock.callCount(), 1);
    assert(await hasGenerationCapacity());
    assert.equal(network.mock.callCount(), 1);
    now += 61_000;
    unavailable = true;
    assert(await hasGenerationCapacity());
    now += 600_000;
    assert.equal(await hasGenerationCapacity(), false);
    unavailable = false;
    used = 50004;
    assert.equal(await hasGenerationCapacity(), false);
    now = end - 5;
    used = 30;
    assert(await hasGenerationCapacity());
    now = end;
    assert.equal(await hasGenerationCapacity(), false);
    await assert.rejects(readUsage("fixture"), /Invalid usage/);
    now = start;
    used = -1;
    await assert.rejects(readUsage("fixture"), /Invalid usage/);
  } finally {
    time.mock.restore();
    network.mock.restore();
  }
  console.log("PASS thresholds, monthly reserve, request coalescing, expired data, quota and rollover");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
