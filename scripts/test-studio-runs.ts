/** node --import tsx --conditions=react-server scripts/test-studio-runs.ts */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mock } from "node:test";
import type { AssetsRunInput, AssetsRunOutput, ScriptRunOutput } from "@/lib/inngest/functions";
import { imageKey, voiceFor, voiceKey } from "@/lib/canvas/assets";

Object.assign(process.env, {
  DATABASE_URL: "",
  VIDLASH_OFFLINE: "1",
  VIDLASH_AI_MOCK: "1",
  VIDLASH_AI_LIVE: "0",
  VIDLASH_MEDIA_LIVE: "0",
});

const requireLocal = createRequire(import.meta.url);

async function main() {
  // Run real handlers and the local script/asset workers. Hold render jobs at
  // the queue boundary. The separate media suite exercises the encoder.
  let cookie = "a".repeat(64);
  let offline = false;
  const jobs: (() => Promise<void>)[] = [];
  mock.method(requireLocal("next/headers"), "cookies", async () => ({ get: () => ({ value: cookie }) }));
  mock.method(requireLocal("next/server"), "after", (fn: () => Promise<void>) => {
    if (offline) throw new Error("Simulated dispatch failure");
    jobs.push(fn);
  });
  const network = mock.method(globalThis, "fetch", async () => {
    throw new Error("Network access in offline suite");
  });
  const { store, usingMemoryStore } = await import("@/lib/server/store");
  assert(usingMemoryStore());
  const { getOwnerId } = await import("@/lib/server/auth");
  const owner = await getOwnerId();
  assert(owner);
  const { validPeriod, billingSandbox, subscription } = await import("@/lib/server/subscriptions");
  const { POST: checkout } = await import("@/app/api/credits/checkout/route");
  process.env.VIDLASH_TEST_BILLING = "0";
  assert.equal(billingSandbox(), false);
  const spoof = await checkout(new Request("http://localhost/api/credits/checkout", {
    method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify({ planId: "creator-monthly", simulate: true }),
  }));
  assert.equal(spoof.status, 501);
  assert.equal(await store.balance(owner), 0);
  assert.equal(await subscription(owner), null);
  const period = { planId: "creator-monthly", startsAt: "2026-01-01T00:00:00Z", endsAt: "2026-02-01T00:00:00Z" };
  assert.equal(validPeriod(period, Date.parse(period.startsAt) - 1), null);
  assert.equal(validPeriod(period, Date.parse(period.startsAt)), period);
  assert.equal(validPeriod(period, Date.parse(period.endsAt)), null);
  assert.equal(validPeriod({ ...period, planId: "starter" }, Date.parse(period.startsAt)), null);
  process.env.VIDLASH_TEST_BILLING = "1";
  for (const [index, planId, credits] of [
    ["1", "creator-monthly", 990], ["2", "pro-monthly", 4990], ["3", "studio-monthly", 9990],
  ] as const) {
    cookie = index.repeat(64);
    const account = await getOwnerId();
    assert(account);
    const key = crypto.randomUUID();
    const activate = () => checkout(new Request("http://localhost/api/credits/checkout", {
      method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify({ planId, simulate: true }),
    }));
    const first = await activate();
    assert.equal(first.status, 200);
    assert.equal((await first.json()).added, credits);
    assert.equal((await (await activate()).json()).added, 0);
    assert.equal(await store.balance(account), credits + 30);
    assert.equal((await subscription(account))?.planId, planId);
  }
  cookie = "a".repeat(64);
  process.env.VIDLASH_TEST_BILLING = "0";
  const { refundRun, chargeRun } = await import("@/lib/server/credits");
  const { POST: script } = await import("@/app/api/scripts/route");
  const { POST: assets } = await import("@/app/api/assets/route");
  const { POST: video } = await import("@/app/api/videos/route");
  const projectId = crypto.randomUUID();
  const character = { kind: "preset", presetId: "dad" } as const;
  const voice = voiceFor(character);
  const brief = { topic: "How do rainbows form?", duration: 30, tone: "eli5" };
  const input = { projectId, brief, character, voice };
  async function post(
    handler: typeof script,
    body: object,
    status: number,
    key: string = crypto.randomUUID(),
  ) {
    const request = new Request("http://localhost", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify(body),
    });
    const response = await handler(request);
    const out = await response.json();
    assert.equal(response.status, status, JSON.stringify(out).slice(0, 300));
    return out;
  }

  async function race(handler: typeof script, body: object, key: string, cost: number) {
    const results = await Promise.all(Array.from({ length: 12 }, () => post(handler, body, 202, key)));
    assert.equal(new Set(results.map((r) => r.runId)).size, 1);
    assert.equal(
      results.reduce((total, r) => total + r.charged, 0),
      cost,
    );
    assert.equal(jobs.length, 1);
    return results[0].runId as string;
  }

  const scriptRunId = await race(script, input, "script-key", 30);
  await jobs.shift()!();
  const run = await store.getRun(scriptRunId);
  assert.equal(run?.status, "done", run?.error ?? undefined);
  assert.equal(await store.balance(owner), 0);
  const changed = { ...input, brief: { ...brief, topic: "What makes bread rise?" } };
  assert.equal((await post(script, changed, 409, "script-key")).code, "idempotency_conflict");
  assert.equal((await post(script, input, 202, "script-key")).runId, scriptRunId);
  assert.deepEqual((await store.getProject(projectId))?.brief, { ...brief, language: "en" });
  const scenes = (run.output as ScriptRunOutput).scenes.map((s) => ({
    sceneId: s.scene_id,
    dialogue: s.dialogue,
    visual: s.visual_idea,
    storyboard: s.storyboard,
  }));
  assert.equal(scenes.length, 6);
  const first = scenes[0];
  const directed = { ...first.storyboard, voice_tag: "[curious]", pause_after_ms: 155 };
  assert.equal(
    imageKey(first.visual, first.storyboard, character),
    imageKey(first.visual, directed, character),
  );
  assert.notEqual(voiceKey(first.dialogue, voice), voiceKey(first.dialogue, voice, directed.voice_tag));
  assert.notEqual(voiceKey(first.dialogue, voice), voiceKey(first.dialogue, { ...voice, speed: 1.2 }));
  assert.notEqual(
    imageKey(first.visual, first.storyboard, character),
    imageKey(first.visual, null, character),
  );
  const assetInput = { projectId, character, scriptRunId, scenes };
  await post(assets, { ...assetInput, expectedCost: 1 }, 409);
  const assetsRunId = await race(assets, { ...assetInput, expectedCost: 0 }, "assets-key", 0);
  await jobs.shift()!();
  const made = await store.getRun(assetsRunId);
  assert.equal(made?.status, "done", made?.error ?? undefined);
  const output = made.output as AssetsRunOutput;
  assert.equal(output.scenes.length, 6);
  const videoInput = { ...assetInput, assetsRunId, captionStyle: "pop" };
  const renderId = await race(video, videoInput, "video-key", 0);
  jobs.shift();
  await store.updateRun(renderId, { status: "done" });
  assert.equal(await store.balance(owner), 0);

  await post(video, { ...videoInput, character: { ...character, presetId: "cat" } }, 409);
  await post(video, { ...videoInput, scenes: [{ ...first, storyboard: directed }, ...scenes.slice(1)] }, 409);
  await post(video, { ...videoInput, scenes: [first, first] }, 400);
  await post(video, { ...videoInput, scriptRunId: crypto.randomUUID() }, 409);
  await post(video, { ...videoInput, scenes: [...scenes].reverse() }, 409);
  await post(assets, { ...assetInput, fromRunId: crypto.randomUUID() }, 404);
  cookie = "b".repeat(64);
  await post(video, videoInput, 404);
  await post(assets, { ...assetInput, fromRunId: assetsRunId }, 404);
  await post(script, input, 404);
  cookie = "a".repeat(64);
  assert.equal(jobs.length, 0);

  const unchanged = await post(assets, { ...assetInput, fromRunId: assetsRunId }, 200, "reuse");
  assert(unchanged.unchanged);
  assert.deepEqual(unchanged.scenes, output.scenes);
  await post(assets, { ...assetInput, fromRunId: assetsRunId, redoImages: [first.sceneId] }, 409, "reuse");
  assert.equal(await store.balance(owner), 0);
  await post(video, videoInput, 409);
  assert.equal((await post(video, videoInput, 202, "video-key")).runId, renderId);
  assert.equal(jobs.length, 0);
  const edited = [{ ...first, dialogue: "Rainbows form in falling water." }, ...scenes.slice(1)];
  const update = await post(assets, { ...assetInput, scenes: edited, fromRunId: unchanged.runId }, 202);
  assert.deepEqual([update.images, update.voices, update.charged], [0, 1, 0]);
  await jobs.shift()!();
  const editedAssets = (await store.getRun(update.runId))?.output as AssetsRunOutput;
  assert.equal(editedAssets.scenes[0].image, output.scenes[0].image);
  assert.deepEqual(editedAssets.scenes.slice(1), output.scenes.slice(1));
  const redo = await post(
    assets,
    {
      ...assetInput,
      scenes: edited,
      fromRunId: update.runId,
      redoImages: [first.sceneId],
      mode: "only-redo",
    },
    202,
  );
  assert.deepEqual([redo.images, redo.voices, redo.charged], [1, 0, 0]);
  await jobs.shift()!();
  const redoInput = (await store.getRun(redo.runId))?.input as AssetsRunInput;
  assert.deepEqual(
    redoInput.scenes.filter((s) => s.makeImage).map((s) => s.sceneId),
    [first.sceneId],
  );
  assert.equal(await store.balance(owner), 0);

  const reordered = await post(
    assets,
    { ...assetInput, scenes: [...edited].reverse(), fromRunId: redo.runId },
    200,
  );
  assert.equal(reordered.scenes[0].sceneId, scenes.at(-1)?.sceneId);
  assert.equal(jobs.length, 0);
  const current = {
    ...videoInput,
    scenes: [...edited].reverse(),
    assetsRunId: reordered.runId,
    captionStyle: "minimal",
  };
  await store.addLedger({ userId: owner, kind: "grant", delta: 41, reason: "Test funds", idempotencyKey: "race" });
  offline = true;
  const muted = mock.method(console, "error", () => {});
  await post(video, current, 503, "offline");
  await post(script, changed, 503, "offline-script");
  muted.mock.restore();
  await post(video, current, 503, "offline");
  await post(script, changed, 503, "offline-script");
  const failed = (await store.ledger(owner, 50)).filter((e) => e.kind === "refund");
  assert.equal(failed.length, 1);
  assert(failed[0].runId);
  assert.equal(await refundRun(failed[0].runId), false);
  await store.updateRun(failed[0].runId, { status: "done" });
  assert.equal((await store.getRun(failed[0].runId))?.status, "failed");
  assert.equal(await store.balance(owner), 41);
  offline = false;
  const spend = store.spend.bind(store);
  const lost = mock.method(store, "spend", async (...args: Parameters<typeof spend>) => {
    await spend(...args);
    throw new Error("Lost balance acknowledgement");
  });
  await post(script, changed, 503, "lost-charge");
  lost.mock.restore();
  await post(script, changed, 503, "lost-charge");
  assert.equal(await store.balance(owner), 41);
  assert.equal(jobs.length, 0);
  const projectFailure = mock.method(store, "updateProject", async () => { throw new Error("project unavailable"); });
  const refundFailure = mock.method(store, "findLedger", async () => { throw new Error("ledger unavailable"); });
  await assert.rejects(post(script, changed, 503, "lost-refund"), /ledger unavailable/);
  projectFailure.mock.restore();
  refundFailure.mock.restore();
  assert.equal(await store.balance(owner), 11);
  for (let i = 0; i < 2; i++) {
    assert.equal((await post(script, changed, 503, "lost-refund")).code, "not_dispatched");
    assert.equal(await store.balance(owner), 41);
    assert.equal(jobs.length, 0);
  }
  const refunded = (await store.ledger(owner, 20)).find(entry => entry.kind === "refund");
  assert(refunded?.runId);
  const terminal = await store.getRun(refunded.runId);
  assert.equal(terminal?.status, "failed");
  const { scriptPipeline } = requireLocal("../lib/inngest/functions");
  for (const cached of [false, true]) {
    const event = { data: { runId: refunded.runId, userId: owner } };
    const step = { run: (name: string, fn: () => unknown) =>
      cached && name === "load" ? { ...terminal, status: "queued" } : fn() };
    await assert.rejects(scriptPipeline.fn({ event, step }), /Run already finished/);
  }
  assert.equal(await store.balance(owner), 41);
  const newScript = await post(script, changed, 202);
  await jobs.shift()!();
  assert.equal((await store.getRun(newScript.runId))?.status, "done");
  await post(video, current, 409);
  await post(assets, assetInput, 409);
  await post(script, changed, 402);
  assert.equal(jobs.length, 0);
  const competing = await Promise.all(
    Array.from({ length: 15 }, () => chargeRun(owner, crypto.randomUUID(), 1, "Race for final credits")),
  );
  assert.equal(competing.filter((c) => c.ok).length, 11);
  assert.equal(await store.balance(owner), 0);
  assert.equal(network.mock.calls.length, 0);
  // Simulate a dropped response twice and a reload. The studio should resume
  // the accepted script without a second charge, even when the first POST was lost.
  network.mock.restore();
  cookie = "c".repeat(64);
  const browserOwner = await getOwnerId();
  assert(browserOwner);
  const memory = new Map<string, string>();
  for (const name of ["localStorage", "sessionStorage"]) {
    Object.defineProperty(globalThis, name, {
      configurable: true,
      value: {
        getItem: (key: string) => memory.get(key) ?? null,
        setItem: (key: string, data: string) => memory.set(key, data),
        removeItem: (key: string) => memory.delete(key),
      },
    });
  }
  const api = await import("@/lib/canvas/api-engine");
  const { GET: status } = await import("@/app/api/runs/[id]/route");
  const { GET: credits } = await import("@/app/api/credits/route");
  const browserInput = {
    ...input,
    projectId: crypto.randomUUID(),
    brief: { ...brief, duration: 30, tone: "eli5", language: "en" } as const,
  };
  const keys: string[] = [];
  mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const request = new Request("http://localhost" + url, init);
    if (url === "/api/credits") return credits();
    if (url.startsWith("/api/runs/")) {
      const id = url.slice("/api/runs/".length);
      return status(request, { params: Promise.resolve({ id }) });
    }
    assert.equal(url, "/api/scripts");
    const key = request.headers.get("Idempotency-Key");
    assert(key);
    keys.push(key);
    const response = await script(request);
    if (keys.length < 3) throw new TypeError("Response lost");
    return response;
  });
  await assert.rejects(api.startScript(browserInput), /couldn’t confirm/);
  assert(api.hasScriptRetry(browserInput));
  const accepted = await api.startScript(browserInput);
  assert(!api.hasScriptRetry(browserInput));
  assert.equal(keys.length, 3);
  assert.equal(new Set(keys).size, 1);
  assert.equal(jobs.length, 1);
  assert.equal(await store.balance(browserOwner), 0);
  await jobs.shift()!();

  memory.set(
    "vidlash-canvas-v1",
    JSON.stringify({
      version: 0,
      state: { ...browserInput, started: true, scriptStatus: "writing", pendingScriptId: accepted },
    }),
  );
  Object.defineProperty(globalThis, "window", {
    value: Object.assign(new EventTarget(), { localStorage, sessionStorage, crypto }),
    configurable: true,
  });
  const { useStudio } = await import("@/lib/canvas/store");
  assert.equal(useStudio.getState().scriptStatus, "writing");
  await useStudio.getState().resumeScript();
  const restored = useStudio.getState();
  assert.equal(restored.script?.runId, accepted);
  assert.equal(restored.scriptStatus, "ready");
  assert.equal(restored.pendingScriptId, undefined);
  assert.equal(jobs.length, 0);
  assert.equal(keys.length, 3);
  await store.addLedger({ userId: browserOwner, kind: "grant", delta: 30, reason: "Test funds", idempotencyKey: "more" });
  const intentional = await api.startScript(browserInput);
  assert.notEqual(accepted, intentional);
  assert.notEqual(keys[2], keys[3]);
  assert.equal(await store.balance(browserOwner), 0);
  jobs.shift();
  console.log(
    "Studio run tests passed. Script and scene workers ran offline. No network, real credits or external stores used.",
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => mock.restoreAll());
