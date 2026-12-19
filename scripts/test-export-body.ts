/** node --conditions=react-server --import tsx --test scripts/test-export-body.ts */
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, open, readFile, readdir, rm, unlink, writeFile, type FileHandle } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { mock, test } from "node:test";
import { transform } from "esbuild";
import * as exportBody from "../lib/server/export-body";
import { LessonError } from "../lib/lessons/author";
import { serveFile } from "../lib/lessons/serve";
import * as http from "../lib/server/http";
import * as pricing from "../lib/billing/pricing";

const { prepareExportBody, ExportCancelledError, ExportValidationError, EXPORT_CHUNK_BYTES, MAX_EXPORT_BYTES } = exportBody;
const largeBytes = Buffer.alloc(2 * 1024 * 1024 + 17, 137);
const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const noAbort = () => new AbortController().signal;

function source(bytes: Uint8Array, options: { length?: number; fail?: boolean; omitLength?: boolean } = {}) {
  let offset = 0;
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset === bytes.byteLength) {
        if (options.fail) controller.error(new Error("source connection failed"));
        else controller.close();
        return;
      }
      const chunk = bytes.subarray(offset, offset + 16 * 1024);
      offset += chunk.byteLength;
      controller.enqueue(chunk);
    },
    cancel() { cancelled = true; },
  }, { highWaterMark: 0 });
  return {
    response: new Response(stream, { headers: {
      "Content-Type": "video/mp4",
      ...(options.omitLength ? {} : { "Content-Length": String(options.length ?? bytes.byteLength) }),
    } }),
    cancelled: () => cancelled,
  };
}

async function temporary<T>(work: (root: string) => Promise<T>) {
  const root = await mkdtemp(path.join(tmpdir(), "vidlash-export-test-"));
  try { return await work(root); }
  finally { await rm(root, { recursive: true, force: true }); }
}

test("small text remains in bounded memory and keeps its exact bytes", async () => temporary(async root => {
  const bytes = Buffer.from("WEBVTT\n\n00:00.000 --> 00:01.000\nA caption.\n");
  const prepared = await prepareExportBody(source(bytes).response, { signal: noAbort(), temporaryRoot: root });
  assert.equal(prepared.storage, "memory");
  assert.equal(prepared.byteLength, bytes.length);
  assert.deepEqual(Buffer.from(await new Response(prepared.body).arrayBuffer()), bytes);
  await prepared.dispose();
  assert.deepEqual(await readdir(root), []);
}));

test("large media is spooled privately and streamed in bounded chunks, then cleaned", async () => temporary(async root => {
  const prepared = await prepareExportBody(source(largeBytes).response, { signal: noAbort(), temporaryRoot: root });
  assert.equal(prepared.storage, "temporary");
  if (process.platform !== "win32") assert.deepEqual(await readdir(root), [], "no named media survives validation");
  const hash = createHash("sha256");
  let size = 0;
  const reader = prepared.body.getReader();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    assert(value.length <= EXPORT_CHUNK_BYTES);
    hash.update(value);
    size += value.length;
  }
  assert.equal(hash.digest("hex"), digest(largeBytes));
  assert.equal(size, largeBytes.length);
  await prepared.dispose();
  assert.deepEqual(await readdir(root), []);
}));

test("truncated, overlong, empty and failed sources fail validation and remove temporary data", async () => temporary(async root => {
  for (const input of [
    source(largeBytes, { length: largeBytes.length + 1 }),
    source(largeBytes, { length: largeBytes.length - 1 }),
    source(Buffer.alloc(0)),
    source(largeBytes, { fail: true }),
  ]) {
    await assert.rejects(prepareExportBody(input.response, { signal: noAbort(), temporaryRoot: root }));
    assert.deepEqual(await readdir(root), []);
  }
  const tooLarge = source(Buffer.from("unread"), { length: MAX_EXPORT_BYTES + 1 });
  await assert.rejects(prepareExportBody(tooLarge.response, { signal: noAbort(), temporaryRoot: root }), ExportValidationError);
  assert(tooLarge.cancelled());
  const unannounced = source(Buffer.alloc(65), { omitLength: true });
  await assert.rejects(prepareExportBody(unannounced.response, {
    signal: noAbort(), memoryBytes: 16, maxBytes: 64, temporaryRoot: root,
  }), ExportValidationError);
  assert(unannounced.cancelled());
  assert.deepEqual(await readdir(root), []);
}));

test("request cancellation interrupts a stalled source after spooling and cleans up", async () => temporary(async root => {
  const cancellation = new AbortController();
  let ready!: () => void;
  const stalled = new Promise<void>(resolve => { ready = resolve; });
  let first = true, cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (first) { first = false; controller.enqueue(largeBytes); }
      else ready();
    },
    cancel() { cancelled = true; },
  }, { highWaterMark: 0 });
  const pending = prepareExportBody(new Response(stream), { signal: cancellation.signal, temporaryRoot: root });
  await stalled;
  cancellation.abort();
  await assert.rejects(pending, ExportCancelledError);
  assert(cancelled);
  assert.deepEqual(await readdir(root), []);
}));

test("consumer cancellation and request abort both close prepared temporary exports", async () => temporary(async root => {
  const partial = await prepareExportBody(source(largeBytes).response, { signal: noAbort(), temporaryRoot: root });
  const reader = partial.body.getReader();
  assert.equal((await reader.read()).value?.length, EXPORT_CHUNK_BYTES);
  await reader.cancel();
  await partial.dispose();
  assert.deepEqual(await readdir(root), []);
  const cancellation = new AbortController();
  const prepared = await prepareExportBody(source(largeBytes).response, { signal: cancellation.signal, temporaryRoot: root });
  cancellation.abort();
  await assert.rejects(new Response(prepared.body).arrayBuffer(), ExportCancelledError);
  await prepared.dispose();
  assert.deepEqual(await readdir(root), []);
}));

test("temporary file descriptors close on completion, cancellation and disk read failure", async () => temporary(async root => {
  const probePath = path.join(root, "probe");
  const probe = await open(probePath, "wx+", 0o600);
  const prototype = Object.getPrototypeOf(probe);
  await probe.close();
  await unlink(probePath);
  for (const mode of ["complete", "cancel", "failure"]) {
    const prepared = await prepareExportBody(source(largeBytes).response, { signal: noAbort(), temporaryRoot: root });
    const read = mode === "failure"
      ? mock.method(prototype, "read", async () => { throw new Error("injected disk read failure"); })
      : mock.method(prototype, "read");
    try {
      if (mode === "failure") await assert.rejects(new Response(prepared.body).arrayBuffer(), /disk read failure/);
      else if (mode === "complete") await new Response(prepared.body).arrayBuffer();
      else {
        const reader = prepared.body.getReader();
        await reader.read();
        await reader.cancel();
      }
      await prepared.dispose();
      assert(read.mock.callCount() > 0);
      const handle = read.mock.calls[0].this as FileHandle;
      assert.equal(handle.fd, -1, mode + " must close the unlinked file descriptor");
      assert.deepEqual(await readdir(root), []);
    } finally {
      read.mock.restore();
      await prepared.dispose();
    }
  }
}));

test("the existing offline file source retains identical export bytes", async () => temporary(async root => {
  await writeFile(path.join(root, "video.mp4"), largeBytes);
  const media = await serveFile(null, root, "video.mp4", "Offline lesson");
  const prepared = await prepareExportBody(media, { signal: noAbort(), temporaryRoot: root });
  assert.equal(digest(new Uint8Array(await new Response(prepared.body).arrayBuffer())), digest(largeBytes));
  await prepared.dispose();
  assert.deepEqual(await readdir(root), ["video.mp4"]);
}));

// Execute the actual route with its external account/provider dependencies
// replaced, so source failure is tested against the real debit ordering.
const routeCode = readFile(path.join(process.cwd(), "app/api/exports/route.ts"), "utf8")
  .then(source => transform(source, { loader: "ts", format: "cjs", target: "node22" }))
  .then(result => result.code);
const require = createRequire(import.meta.url);
async function routeFixture(root: string) {
  const state = {
    owner: "owned-account" as string | null,
    balance: 100, paid: [true, true], ledger: false,
    spend: { ok: true, replayed: false, balance: 80 },
    spends: [] as Record<string, unknown>[], reads: [] as unknown[][],
    prepared: [] as exportBody.PreparedExport[],
    media: async () => source(largeBytes).response,
  };
  const modules: Record<string, unknown> = {
    "@/lib/billing/pricing": pricing,
    "@/lib/lessons/author": { LessonError },
    "@/lib/server/auth": { getOwnerId: async () => state.owner },
    "@/lib/server/credits": { getBalance: async () => state.balance },
    "@/lib/server/subscriptions": { subscription: async () => state.paid.shift() ?? true },
    "@/lib/server/http": http,
    "@/lib/server/export-media": { exportMedia: async (...args: unknown[]) => { state.reads.push(args); return state.media(); } },
    "@/lib/server/export-body": {
      ...exportBody,
      prepareExportBody: async (media: Response, options: { signal: AbortSignal }) => {
        const prepared = await prepareExportBody(media, { ...options, temporaryRoot: root });
        state.prepared.push(prepared);
        return prepared;
      },
    },
    "@/lib/server/store": { store: {
      findLedger: async () => state.ledger,
      spend: async (input: Record<string, unknown>) => { state.spends.push(input); return state.spend; },
    } },
  };
  const routeModule = { exports: {} as { POST: (request: Request) => Promise<Response> } };
  new Function("require", "module", "exports", await routeCode)(
    (name: string) => modules[name] ?? require(name), routeModule, routeModule.exports,
  );
  return { state, POST: routeModule.exports.POST };
}
const videoId = "11111111-1111-4111-8111-111111111111";
function exportRequest(signal?: AbortSignal) {
  return new Request("https://app.invalid/api/exports", {
    method: "POST", signal,
    headers: { "Content-Type": "application/json", "Idempotency-Key": randomUUID() },
    body: JSON.stringify({ id: videoId, file: "video.mp4" }),
  });
}

test("actual export route never debits failed or truncated source reads", async () => temporary(async root => {
  for (const media of [
    () => source(largeBytes, { length: largeBytes.length + 1 }).response,
    () => source(largeBytes, { fail: true }).response,
  ]) {
    const { POST, state } = await routeFixture(root);
    state.media = async () => media();
    const response = await POST(exportRequest());
    assert.equal(response.status, 503);
    assert.equal(state.spends.length, 0);
    assert.deepEqual(state.reads, [[state.owner, videoId, "video.mp4"]]);
    assert.deepEqual(await readdir(root), []);
  }
}));

test("actual export route preserves billing, owner and attachment headers after full validation", async () => temporary(async root => {
  const { POST, state } = await routeFixture(root);
  const request = exportRequest();
  const response = await POST(request);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Content-Type"), "video/mp4");
  assert.equal(response.headers.get("Content-Length"), String(largeBytes.length));
  assert.equal(response.headers.get("Content-Disposition"), 'attachment; filename="vidlash-11111111-video.mp4"');
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(response.headers.get("Cross-Origin-Resource-Policy"), "same-origin");
  assert.equal(response.headers.get("X-Credits-Remaining"), "80");
  assert.deepEqual(state.spends, [{
    userId: state.owner, idempotencyKey: "export:" + state.owner + ":" + request.headers.get("Idempotency-Key"),
    delta: -pricing.EXPORT_COST, kind: "spend", reason: "Export · video.mp4 · 11111111",
  }]);
  assert.equal(state.prepared[0].storage, "temporary");
  assert.equal(digest(new Uint8Array(await response.arrayBuffer())), digest(largeBytes));
  await state.prepared[0].dispose();
  assert.deepEqual(await readdir(root), []);
}));

test("plan expiry, insufficient funds, replay and request cancellation discard prepared exports", async () => temporary(async root => {
  for (const condition of ["plan", "balance", "replay", "cancel"] as const) {
    const { POST, state } = await routeFixture(root);
    const cancellation = new AbortController();
    if (condition === "plan") state.paid = [true, false];
    if (condition === "balance") state.spend = { ok: false, replayed: false, balance: 0 };
    if (condition === "replay") state.spend = { ok: true, replayed: true, balance: 80 };
    if (condition === "cancel") state.media = async () => {
      cancellation.abort();
      return source(largeBytes).response;
    };
    const response = await POST(exportRequest(cancellation.signal));
    assert.equal(response.status, condition === "cancel" || condition === "replay" ? 409 : 402);
    if (condition === "plan" || condition === "cancel") assert.equal(state.spends.length, 0);
    for (const prepared of state.prepared) await prepared.dispose();
    assert.deepEqual(await readdir(root), []);
  }
}));

test("unauthenticated and foreign-owned exports cannot reach debit", async () => temporary(async root => {
  const anonymous = await routeFixture(root);
  anonymous.state.owner = null;
  assert.equal((await anonymous.POST(exportRequest())).status, 401);
  assert.equal(anonymous.state.reads.length, 0);
  assert.equal(anonymous.state.spends.length, 0);
  const foreign = await routeFixture(root);
  foreign.state.media = async () => { throw new LessonError("Video not found.", 404); };
  assert.equal((await foreign.POST(exportRequest())).status, 404);
  assert.equal(foreign.state.spends.length, 0);
  assert.deepEqual(foreign.state.reads, [["owned-account", videoId, "video.mp4"]]);
}));
