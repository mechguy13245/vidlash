// End-to-end offline API exercise. Refuse to submit to a connected instance.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
const base = "http://127.0.0.1:" + Number(process.env.PORT || 3001);
const bot = { headers: { "user-agent": "Googlebot" }, redirect: "manual" };
const home = await fetch(base + "/", bot);
assert.equal(home.status, 200);
assert.equal(home.headers.get("x-robots-tag"), null);
const html = await home.text();
assert.doesNotMatch(html, /<meta name="robots"[^>]*noindex/i);
assert.doesNotMatch(html, /<a\b[^>]*href="\/studio(?:[?#"]|\/)/i);
const robots = await (await fetch(base + "/robots.txt", bot)).text();
assert.match(robots, /^Allow: \/$/m);
for (const prefix of ["/auth/", "/account", "/api/"]) assert(robots.includes("Disallow: " + prefix));
assert(!robots.includes("Disallow: /studio"));
const sitemap = await (await fetch(base + "/sitemap.xml", bot)).text();
const entries = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), m => m[1]);
assert.deepEqual(entries.map(entry => new URL(entry).pathname), ["/", "/pricing"]);
assert(robots.includes("Sitemap: " + entries[0] + "sitemap.xml"));
const healthResponse = await fetch(base + "/api/health", bot);
assert.match(healthResponse.headers.get("x-robots-tag") ?? "", /noindex/);
const studio = await fetch(base + "/studio?topic=First+lesson", bot);
assert.equal(studio.status, 308);
const studioTarget = new URL(studio.headers.get("location"), base);
assert.equal(studioTarget.pathname, "/");
assert.equal(studioTarget.searchParams.get("topic"), "First lesson");
console.log("PASS public landing page, crawler rules, Studio redirect and private route headers");
const health = await (await fetch(base + "/api/health")).json();
for (const [field, value] of Object.entries({
  offline: true,
  store: "memory",
  storage: "local",
  jobs: "local",
}))
  assert.equal(health[field], value);
for (const route of ["/login", "/signup", "/account"]) {
  const response = await fetch(base + route + "?topic=First+lesson&next=/account&message=test", {
    redirect: "manual",
  });
  assert.equal(response.status, 303);
  const target = new URL(response.headers.get("location"), base);
  assert.equal(target.pathname + target.search, "/?topic=First+lesson");
}
console.log("PASS offline account links return to the creator and preserve only the topic");
const api = "/api/lessons";
const session = async () => {
  const r = await fetch(base + api);
  assert.equal(r.status, 200);
  const cookie = r.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=strict/i);
  return cookie.split(";")[0];
};
const a = await session(),
  b = await session();
assert.notEqual(a, b);
async function call(path, status = 200, { cookie = a, body, method, headers } = {}) {
  const response = await fetch(base + path, {
    method: method || (body ? "POST" : "GET"),
    headers: { cookie, "content-type": "application/json", ...headers },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
    signal: AbortSignal.timeout(120000),
  });
  if (response.status !== status)
    assert.fail(
      path +
        " expected " +
        status +
        " received " +
        response.status +
        " " +
        (await response.text()).slice(0, 200),
    );
  return response;
}
const json = async (...args) => (await call(...args)).json();
async function wait(path) {
  const deadline = Date.now() + 180000;
  const stages = new Set();
  while (Date.now() < deadline) {
    const data = await json(path);
    const item = data.job || data;
    stages.add(item.stage);
    if (item.status === "failed") assert.fail(item.error);
    if (item.status === "done") {
      console.log("PASS", path.split("/")[2], [...stages].join(" → "));
      return item;
    }
    await delay(400);
  }
  assert.fail("Job timed out");
}
const balance = async () => (await json("/api/credits")).balance;
const plans = await json("/api/plans");
assert.equal(plans.usdPerCredit, 0.1);
assert.equal(plans.costs.video60s, 50);
assert.deepEqual(plans.plans.map(p => [p.name, p.priceUsd, p.credits, p.videos60s]), [
  ["Starter",99,990,19], ["Business",499,4990,99], ["Enterprise",999,9990,199],
]);
const starterCredits = 990;
assert.equal(plans.checkoutAvailable, false);
assert.equal((await json("/api/credits")).paid, false);
assert.equal((await json("/api/credits")).sandbox, true, "Run against the isolated release instance with VIDLASH_TEST_BILLING=1");
await call("/api/credits/checkout", 501, { body: { planId: "creator-monthly" } });
await call("/api/credits/checkout", 400, { body: { planId: "local-test" } });
const exportRequest = (id, file = "video.mp4", key = randomUUID()) =>
  ({ body: { id, file }, headers: { "Idempotency-Key": key } });
const body = { id: randomUUID(), prompt: "How do rainbows form?", duration: 30, captionStyle: "marker" };
await call(api, 400, { body: { ...body, captionStyle: "invalid" } });
await call(api, 400, { body: { ...body, captionOnly: true } });
await call(api, 403, { body, headers: { origin: "https://other.invalid" } });
await call(api, 415, { body, headers: { "content-type": "text/plain" } });
await call(api, 413, { body: { ...body, prompt: "X".repeat(25000) } });
for (const prompt of ["  ", "X".repeat(1001)]) await call(api, 400, { body: { ...body, prompt } });
await call(api, 422, { body: { ...body, prompt: "Explain this" } });
assert.equal((await json(api)).jobs.length, 0);
assert.equal(await balance(), 30, "invalid submissions cannot burn credits");
await call("/api/exports", 402, exportRequest(body.id));
await Promise.all([call(api, 202, { body }), call(api, 202, { body })]);
await call(api, 409, { body: { ...body, duration: 60 } });
const path = api + "/" + body.id;
await call(path, 404, { cookie: b });
const cancelled = { ...body, id: randomUUID() };
assert.equal(await balance(), 0, "concurrent replays only debit once");
await call(api, 402, { body: cancelled });
await call(api + "/" + cancelled.id, 404);
await call("/api/exports", 402, exportRequest(body.id));
const activate = { headers: { "Idempotency-Key": randomUUID() }, body: { planId: "creator-monthly", simulate: true } };
await call("/api/credits/checkout", 400, { ...activate, body: { ...activate.body, credits: 999999 } });
assert.equal((await json("/api/credits/checkout", 200, activate)).added, starterCredits);
assert.equal((await json("/api/credits/checkout", 200, activate)).added, 0);
assert.equal((await json("/api/credits")).paid, true);
assert.equal(await balance(), starterCredits);
await call(api, 202, { body: cancelled });
assert.equal(await balance(), starterCredits - 30);
const stop = api + "/" + cancelled.id + "?cancel=1";
await call(stop, 404, { cookie: b, method: "DELETE" });
await call(stop, 200, { method: "DELETE" });
assert.equal(await balance(), starterCredits, "queued cancellation gives back the start price");
await call(api + "/" + cancelled.id, 404);
await call(path, 404, { method: "DELETE", cookie: b });
const video = await wait(path);
assert.equal(video.lesson.mode, "sample");
assert.equal(video.captionStyle, "marker");
const feedback = { method: "PATCH", body: { feedback: "helpful" } };
await call(path, 404, { ...feedback, cookie: b });
await call(path, 403, { ...feedback, headers: { origin: "https://other.invalid" } });
await call(path, 400, { ...feedback, body: { feedback: "unclear", email: "private" } });
await call(path, 400, { ...feedback, body: { feedback: "some text" } });
assert.deepEqual(await json(path, 200, feedback), feedback.body);
assert.deepEqual(await json(path, 200, feedback), feedback.body);
assert.equal((await json(path)).job.feedback, "helpful");
await call(path, 200, { ...feedback, body: { feedback: "inaccurate" } });
assert.equal((await json(api)).jobs[0].feedback, "inaccurate");
await call(path, 200, { ...feedback, body: { feedback: null } });
assert.equal((await json(path)).job.feedback, undefined);
console.log("PASS voluntary feedback with ownership, update, replay and removal");
assert.equal(video.sceneStarts.length, video.lesson.scenes.length);
assert.equal(video.sceneStarts[0], 0);
assert(
  video.sceneStarts.every((value, i) => value < video.seconds && (!i || value > video.sceneStarts[i - 1])),
);
await call(path + "?cancel=1", 409, { method: "DELETE" });
assert.equal((await json(api)).jobs.length, 1);
await call(path + "/video.mp4", 404, { cookie: b });
await call(path + "/.voice", 404);
const part = await call(path + "/video.mp4", 206, { headers: { range: "bytes=0-31" } });
assert.match(part.headers.get("content-range"), /^bytes 0-31\//);
assert.equal(Buffer.from(await part.arrayBuffer()).toString("ascii", 4, 8), "ftyp");
await call(path + "/video.mp4", 416, { headers: { range: "bytes=999999999999-" } });
const head = await call(path + "/video.mp4?download=1", 200, { method: "HEAD" });
assert.equal(head.headers.get("content-disposition"), null);

assert.equal(head.headers.get("content-type"), "video/mp4");
const mp4 = await call(path + "/video.mp4?download=1");
const size = (await mp4.arrayBuffer()).byteLength;
assert(size > 10000);
assert.equal(size, Number(part.headers.get("content-range").split("/")[1]));
if (head.headers.has("content-length")) assert.equal(size, Number(head.headers.get("content-length")));
await call(path + "/captions.vtt", 404);
await call(path + "/transcript.txt?download=1", 404);
await call("/api/exports", 400, { body: { id: video.id, file: "video.mp4" } });
await call("/api/exports", 403, { ...exportRequest(video.id), headers: { ...exportRequest(video.id).headers, "sec-fetch-site": "cross-site" } });
await call("/api/exports", 404, exportRequest(randomUUID()));
await call("/api/exports", 402, { ...exportRequest(video.id), cookie: b });
await call("/api/exports", 402, { ...exportRequest(video.id, "captions.vtt"), cookie: b });
await call("/api/credits/checkout", 200, { ...activate, cookie: b });
await call("/api/exports", 404, { ...exportRequest(video.id), cookie: b });
assert.equal((await json("/api/credits", 200, { cookie: b })).balance, starterCredits + 30);
assert.equal(await balance(), starterCredits);
const exportOnce = exportRequest(video.id);
const master = await call("/api/exports", 200, exportOnce);
assert.match(master.headers.get("content-disposition"), /attachment; filename=.*mp4/);
assert((await master.arrayBuffer()).byteLength > size, "the paid MP4 must differ from the preview");
await call("/api/exports", 409, exportOnce);
assert.equal(await balance(), starterCredits - 20);
await (await call("/api/exports", 200, exportRequest(video.id))).arrayBuffer();
assert.equal(await balance(), starterCredits - 40, "a separate export is another charge");
assert.match(await (await call("/api/exports", 200, exportRequest(video.id, "captions.vtt"))).text(), /^WEBVTT/);
assert.match(await (await call("/api/exports", 200, exportRequest(video.id, "transcript.txt"))).text(), /rainbow/i);
assert.equal(await balance(), starterCredits - 42);
console.log("PASS paid export, locked previews, owner checks, idempotency and per-file debits");
const revised = {
  id: randomUUID(),
  parentId: body.id,
  prompt: "Change my script",
  duration: 30,
  notes: "A wheel turns around an axle. A larger wheel goes farther in one full turn.",
};
await call(api, 404, { body: revised, cookie: b });
await call(api, 202, { body: revised });
const updated = await wait(api + "/" + revised.id);
assert.equal(updated.lesson.scenes.map((s) => s.narration).join(" "), revised.notes);
assert.equal(updated.captionStyle, "marker");
const newStyle = {
  id: randomUUID(),
  parentId: revised.id,
  prompt: "Change caption style",
  captionOnly: true,
  captionStyle: "classic",
};
await call(api, 404, { body: newStyle, cookie: b });
await call(api, 202, { body: newStyle });
const restyled = await wait(api + "/" + newStyle.id);
assert.equal(restyled.captionStyle, "classic");
assert.deepEqual(restyled.lesson, updated.lesson);
assert.deepEqual(restyled.sceneStarts, updated.sceneStarts);
assert.equal(restyled.seconds, updated.seconds);
const contents = async (id, file) => Buffer.from(await (await (file === "poster.jpg" ?
  call(api + "/" + id + "/" + file) : call("/api/exports", 200, exportRequest(id, file)))).arrayBuffer());
for (const file of ["captions.vtt", "transcript.txt"])
  assert((await contents(newStyle.id, file)).equals(await contents(revised.id, file)));
assert(!(await contents(newStyle.id, "poster.jpg")).equals(await contents(revised.id, "poster.jpg")));
await call(api + "/" + newStyle.id, 200, { method: "DELETE" });
await call(path, 200, { method: "DELETE" });
await call(path + "/video.mp4", 404);
await call(api + "/" + revised.id, 200, { method: "DELETE" });
console.log("PASS ownership, validation, replay, byte ranges, files, revisions, deletion");
const projectId = randomUUID();
const character = { kind: "preset", presetId: "dad" };
const script = {
  projectId,
  brief: { topic: "What makes bread rise?", duration: 30, tone: "eli5" },
  character,
  voice: { voiceId: "narrator", speed: 1, emotion: "upbeat" },
};
const start = await balance();
// Includes one caption-style-only version at 5 credits instead of a full 30-credit start.
assert.equal(start, starterCredits - 81);
const headers = { "Idempotency-Key": randomUUID() };
const { runId } = await json("/api/scripts", 202, { body: script, headers });
assert.equal((await json("/api/scripts", 202, { body: script, headers })).runId, runId);
await call("/api/scripts", 409, {
  body: { ...script, brief: { ...script.brief, topic: "A different topic" } },
  headers,
});
await call("/api/runs/" + runId, 404, { cookie: b });
const draft = await wait("/api/runs/" + runId);
const scenes = draft.output.scenes.map((s) => ({
  sceneId: s.scene_id,
  dialogue: s.dialogue,
  visual: s.visual_idea,
  storyboard: s.storyboard,
}));
const data = { projectId, scriptRunId: runId, character, scenes };
const { runId: assetsRunId } = await json("/api/assets", 202, { body: data, headers });
const assets = await wait("/api/runs/" + assetsRunId);
assert.equal(assets.output.scenes.length, 6);
assert.match(assets.output.scenes[0].image, /^data:image/);
const videoInput = { ...data, assetsRunId, captionStyle: "minimal" };
await call("/api/videos", 409, {
  body: { ...videoInput, scenes: scenes.map((s, i) => (i ? s : { ...s, dialogue: "A changed line." })) },
});
const { runId: final } = await json("/api/videos", 202, { body: videoInput, headers });
const result = await wait("/api/runs/" + final);
assert.equal((await json(api + "/" + final)).job.captionStyle, "classic");
await call(result.output.videoUrl, 200, { method: "HEAD" });
await call(result.output.videoUrl, 404, { cookie: b });
assert.equal(await balance(), start - 30);
await (await call("/api/exports", 200, exportRequest(final))).arrayBuffer();
assert.equal(await balance(), start - 50);
const availableExports = Math.floor((start - 50) / 20);
const race = await Promise.all(Array.from({ length: availableExports + 4 }, () =>
  fetch(base + "/api/exports", { method: "POST", headers: {
    cookie: a, "content-type": "application/json", "Idempotency-Key": randomUUID(),
  }, body: JSON.stringify({ id: final, file: "video.mp4" }) })));
assert.equal(race.filter(r => r.status === 200).length, availableExports);
assert.equal(race.filter(r => r.status === 402).length, 4);
await Promise.all(race.map(r => r.arrayBuffer()));
assert.equal(await balance(), (start - 50) % 20, "concurrent exports cannot overdraw");
await call(api + "/" + final, 200, { method: "DELETE" });
console.log("PASS Studio preview, 50 credits for idea + export, concurrent spending");
