/** Browser-session isolation without accounts, provider calls or real browser storage. */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mock } from "node:test";
import { PrivateDraftSession } from "../lib/private-draft-session";
import { authMessage } from "../lib/auth-messages";

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() { return values.size; },
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
    removeItem: key => { values.delete(key); },
    clear: () => values.clear(),
    key: index => [...values.keys()][index] ?? null,
  };
}

const channels = new Set<FakeChannel>();
class FakeChannel extends EventTarget {
  constructor(readonly name: string) { super(); channels.add(this); }
  postMessage(data: unknown) {
    for (const peer of channels) if (peer !== this && peer.name === this.name) {
      peer.dispatchEvent(new MessageEvent("message", { data }));
    }
  }
  close() { channels.delete(this); }
}

function tab(localStorage: Storage, sessionStorage = memoryStorage(), channel = false) {
  const events = new EventTarget();
  return Object.assign(events, {
    localStorage,
    sessionStorage,
    crypto,
    ...(channel ? { BroadcastChannel: FakeChannel } : {}),
  }) as unknown as Window & typeof globalThis;
}

function seed(storage: Storage) {
  storage.setItem("vidlash-draft", "Private question");
  storage.setItem("vidlash-submission", "Private pending submission");
  storage.setItem("vidlash:retry:lesson:one", "Private edited narration");
  storage.setItem("vidlash-export:one:video.mp4", "Pending export");
  storage.setItem("unrelated-preference", "keep");
}

function assertCleared(storage: Storage) {
  for (const key of ["vidlash-draft", "vidlash-submission", "vidlash:retry:lesson:one", "vidlash-export:one:video.mp4"]) {
    assert.equal(storage.getItem(key), null, key);
  }
  assert.equal(storage.getItem("unrelated-preference"), "keep");
}

// No owner means that the account lookup is unresolved. Preserve storage without exposing it.
const view = tab(memoryStorage());
seed(view.sessionStorage);
const original = new PrivateDraftSession(view);
assert.equal(original.readTab("vidlash-draft"), null);
assert.equal(original.writeTab("vidlash-draft", "unknown"), false);
original.bindOwner("first");
assertCleared(view.sessionStorage);
seed(view.sessionStorage);
const reloaded = new PrivateDraftSession(view);
reloaded.bindOwner(null);
assert.equal(reloaded.readTab("vidlash-draft"), null);
reloaded.bindOwner("first");
assert.equal(reloaded.readTab("vidlash-draft"), "Private question");
assert.equal(reloaded.readTab("vidlash-export:one:video.mp4"), "Pending export");
reloaded.bindOwner("second");
assertCleared(view.sessionStorage);
assert.equal(original.writeTab("vidlash-draft", "Stale owner"), false);
assert(reloaded.writeTab("vidlash-draft", "Second question"));
assert.equal(original.readTab("vidlash-draft"), null);
reloaded.bindOwner("guest");
assertCleared(view.sessionStorage);
original.dispose();
reloaded.dispose();

const shared = memoryStorage();
const creator = tab(shared);
const account = tab(shared);
const creatorSession = new PrivateDraftSession(creator);
const accountSession = new PrivateDraftSession(account);
seed(creator.sessionStorage);
seed(account.sessionStorage);
shared.setItem("vidlash-canvas-v1", "Old Studio state");
shared.setItem("vidlash-pending-topic", "Private topic");
shared.setItem("vidlash-muted", "1");
let notifications = 0;
creatorSession.subscribe(() => notifications++);
accountSession.end();
assertCleared(account.sessionStorage);
assert.equal(shared.getItem("vidlash-canvas-v1"), null);
assert.equal(shared.getItem("vidlash-pending-topic"), null);
assert.equal(shared.getItem("vidlash-muted"), "1");

// An old tab cannot re-save its memory while its storage event is still queued.
creatorSession.storage.setItem("vidlash-canvas-v1", "Stale write");
assert.equal(shared.getItem("vidlash-canvas-v1"), null);
assert.equal(notifications, 1);
assert(creatorSession.getSnapshot());
assertCleared(creator.sessionStorage);
shared.setItem("vidlash-canvas-v1", "New account draft");
creatorSession.storage.setItem("vidlash-canvas-v1", "Another stale write");
creatorSession.storage.removeItem("vidlash-canvas-v1");
assert.equal(creatorSession.storage.getItem("vidlash-canvas-v1"), null);
assert.equal(shared.getItem("vidlash-canvas-v1"), "New account draft");

// A tab absent during logout clears its session drafts before restoring a page.
const dormantStorage = memoryStorage();
seed(dormantStorage);
const resumed = new PrivateDraftSession(tab(shared, dormantStorage));
assertCleared(dormantStorage);
assert.equal(resumed.getSnapshot(), false);
assert.equal(resumed.storage.getItem("vidlash-canvas-v1"), "New account draft");

// Both the normal storage event and bfcache/focus recovery close active editors.
for (const eventName of ["storage", "pageshow", "focus"]) {
  const local = memoryStorage();
  const view = tab(local);
  const active = new PrivateDraftSession(view);
  seed(view.sessionStorage);
  let changed = 0;
  active.subscribe(() => changed++);
  local.setItem("vidlash-private-session", crypto.randomUUID());
  const event = new Event(eventName);
  if (eventName === "storage") Object.defineProperty(event, "key", { value: "vidlash-private-session" });
  view.dispatchEvent(event);
  assert.equal(changed, 1, eventName);
  assertCleared(view.sessionStorage);
  active.dispose();
}

// Blocked local storage does not prevent cleanup or notification through the channel.
const blocked = new Proxy(memoryStorage(), { get() { throw new Error("Storage blocked"); } });
const first = tab(blocked, memoryStorage(), true);
const second = tab(blocked, memoryStorage(), true);
const firstSession = new PrivateDraftSession(first);
const secondSession = new PrivateDraftSession(second);
seed(first.sessionStorage);
seed(second.sessionStorage);
firstSession.end();
assert(secondSession.getSnapshot());
assertCleared(first.sessionStorage);
assertCleared(second.sessionStorage);
for (const session of [creatorSession, accountSession, resumed, firstSession, secondSession]) session.dispose();
assert.equal(channels.size, 0);
assert.match(authMessage("signout") ?? "", /sign-out could not be confirmed/);
assert.equal(authMessage("arbitrary provider error"), undefined);

async function checkSignout() {
  // An in-flight submission/revision completion cannot recreate a tab draft.
  const local = memoryStorage();
  const delayedTab = tab(local);
  const delayedSession = new PrivateDraftSession(delayedTab);
  delayedSession.bindOwner("first");
  assert(delayedSession.writeTab("vidlash-draft", "Before request"));
  let finish!: () => void;
  const response = new Promise<void>(resolve => { finish = resolve; });
  const completion = response.then(() => delayedSession.writeTab("vidlash-draft", "Late response"));
  delayedSession.end();
  finish();
  assert.equal(await completion, false);
  assert.equal(delayedTab.sessionStorage.getItem("vidlash-draft"), null);
  delayedSession.dispose();

  const requireLocal = createRequire(import.meta.url);
  const previousSite = process.env.NEXT_PUBLIC_SITE_URL;
  process.env.NEXT_PUBLIC_SITE_URL = "https://vidlash.example";
  const deleted: string[] = [];
  const scopes: string[] = [];
  let result = "success";
  mock.method(requireLocal("next/headers"), "cookies", async () => ({
    getAll: () => [],
    delete: (key: string) => deleted.push(key),
  }));
  mock.method(requireLocal("next/cache"), "revalidatePath", () => {});
  mock.method(requireLocal("@supabase/ssr/dist/main/createServerClient"), "createServerClient", () => ({
    auth: { signOut: async ({ scope }: { scope: string }) => {
      scopes.push(scope);
      if (result === "throw") throw new Error("Private provider details");
      return { error: result === "error" ? new Error("Private provider details") : null };
    } },
  }));
  try {
    const { NextRequest } = await import("next/server");
    const { POST } = await import("../app/auth/signout/route");
    const request = (origin: string, accept = "text/html") => new NextRequest("https://vidlash.example/auth/signout", {
      method: "POST", headers: { origin, accept },
    });
    assert.equal((await POST(request("https://unrelated.example"))).status, 403);
    assert.equal(deleted.length, 0);
    assert.equal(scopes.length, 0);
    for (result of ["success", "error", "throw"]) {
      const response = await POST(request("https://vidlash.example"));
      assert.equal(response.status, 303);
      assert.equal(response.headers.get("cache-control"), "private, no-store");
      const target = new URL(response.headers.get("location")!);
      assert.equal(target.pathname, "/login");
      const code = target.searchParams.get("message");
      if (result === "success") assert.equal(code, null);
      else assert.match(authMessage(code!) ?? "", /sign-out could not be confirmed/);
      assert(!target.href.includes("Private"));
      const json = await POST(request("https://vidlash.example", "application/json"));
      assert.equal(json.status, result === "success" ? 200 : 503);
      assert.equal(json.headers.get("cache-control"), "private, no-store");
      assert.deepEqual(await json.json(), { ok: result === "success" });
    }
    assert.deepEqual(scopes, Array(6).fill("local"));
    assert.deepEqual(deleted, ["vidlash-library", "vidlash-library"]);
  } finally {
    mock.restoreAll();
    if (previousSite === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = previousSite;
  }
}

checkSignout().then(() => {
  console.log("PASS draft owner changes, cross-tab draft clearing, delayed writes, resumed tabs, blocked storage and local sign-out success/failure");
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
