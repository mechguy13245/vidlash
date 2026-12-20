// Run against an isolated offline server with VIDLASH_LESSON_MODEL=off,
// VIDLASH_TEST_BILLING=1 and a temporary VIDLASH_DATA_DIR.
// NODE_PATH=<playwright node_modules> CHROME_PATH=<browser executable> \
//   node scripts/quality/test-studio.mjs http://127.0.0.1:<port>
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const origin = process.argv[2];
assert.match(origin ?? "", /^http:\/\/127\.0\.0\.1:\d+$/);
assert.notEqual(new URL(origin).port, "3001", "Use an isolated offline test build");
const health = await (await fetch(origin + "/api/health", { redirect: "error" })).json();
assert.equal(health.offline, true);
assert.equal(health.store, "memory");
assert.equal(health.lessonWriter, "scripts-and-examples");

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const page = await browser.newPage({
  viewport: { width: 1280, height: 800 }, reducedMotion: "reduce", serviceWorkers: "block",
});
page.setDefaultTimeout(15000);
const errors = [];
const exports = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("response", (res) => {
  if (res.status() >= 400) errors.push([new URL(res.url()).pathname, res.status()]);
});
await page.route("**/*", route => {
  const req = route.request();
  const url = new URL(req.url());
  if (url.origin !== origin) {
    errors.push("External request " + url.origin);
    return route.abort();
  }
  if (url.pathname === "/api/exports" && req.method() === "POST") exports.push(req.postDataJSON());
  return route.continue();
});
const panel = name => page.locator(".vc-node").filter({ has: page.getByRole("heading", { name, exact: true }) });
const action = name => page.locator(".vc-topbar").getByRole("button", { name });
const jump = name => page.getByRole("navigation", { name: "Jump to a step" }).getByRole("button", { name, exact: true }).click();
const radio = (step, name) => panel(step).getByRole("radio", { name });
const credits = async () => (await page.request.get(origin + "/api/credits")).json();
const script = panel("Script");
const assets = panel("Assets");
const video = panel("Video preview");
const download = video.getByRole("button", { name: /Download MP4/ });
const player = video.locator("video");

async function inspectScene() {
  const thumbnail = assets.getByRole("button", { name: "Enlarge scene 3" });
  const image = thumbnail.locator("img");
  await image.evaluate(img => img.decode());
  assert.equal(await image.evaluate(img => getComputedStyle(img).objectFit), "contain");
  const size = await image.boundingBox();
  await thumbnail.click();
  const modal = page.getByRole("dialog", { name: "Scene 3" });
  await modal.waitFor();
  const enlarged = modal.locator("img");
  await enlarged.evaluate(img => img.decode());
  assert.equal(await enlarged.getAttribute("src"), await image.getAttribute("src"));
  assert((await enlarged.boundingBox()).width > size.width);
  assert(await enlarged.evaluate(img => {
    const box = img.getBoundingClientRect();
    return box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight;
  }));
  await page.keyboard.press("Escape");
  await modal.waitFor({ state: "detached" });
}

try {
  await page.goto(origin + "/studio");
  await page.getByLabel("Your prompt").waitFor();
  const initial = await credits();
  assert(initial.sandbox && !initial.paid && initial.balance === 30);
  const pricing = page.locator("#vc-idea-pricing");
  await pricing.getByText(/30 credits include the script, voice, images and previews/).waitFor();
  assert.match(await pricing.innerText(), /MP4 downloads need a paid plan/);
  await page.getByRole("button", { name: "Bread", exact: true }).click();
  await page.getByRole("button", { name: /^Write script/ }).click();
  await script.getByLabel("Scene 1 dialogue").waitFor();
  assert.equal((await credits()).balance, 0);
  const add = script.getByRole("button", { name: "Add scene below scene 1" });
  for (const n of [7, 8]) {
    await add.click();
    await script.getByText(new RegExp(n + " scenes$")).waitFor();
    assert.equal(await assets.getByRole("listitem").count(), n);
  }
  assert(await add.isDisabled());
  assert.match(await add.innerText(), /8-scene limit/);
  for (let i = 0; i < 2; i++) await script.getByRole("button", { name: "Remove scene 2" }).click();
  await jump("Style");
  await radio("Style", "Marker").check();
  assert(await radio("Video preview", "Marker").isChecked());
  await action(/^Generate assets/).click();
  await action(/^Make preview/).waitFor();
  await inspectScene();
  await action(/^Make preview/).click();
  await player.waitFor({ timeout: 180000 });
  assert.equal((await credits()).balance, 0, "Assets and preview are included");
  const src = await player.getAttribute("src");
  const id = src.match(/^\/api\/lessons\/([a-f0-9-]+)\/video\.mp4$/)?.[1];
  assert(id);
  const { job } = await (await page.request.get(origin + "/api/lessons/" + id)).json();
  assert.equal(job.captionStyle, "marker");
  await action("Play preview").click();
  await page.waitForFunction(() => {
    const video = document.querySelector(".vc-final video");
    return video && !video.paused && video.currentTime > .1;
  });
  await radio("Video preview", "Classic").check();
  await video.getByText("Previous render", { exact: true }).waitFor();
  assert(await action(/^Remake preview/).isVisible());
  assert(await player.evaluate(v => v.paused));
  assert.equal(await download.count(), 0);
  assert(await radio("Style", "Classic").isChecked());
  await page.reload();
  await video.getByText("Previous render", { exact: true }).waitFor();
  assert.equal(await download.count(), 0);

  await page.setViewportSize({ width: 360, height: 740 });
  await jump("Assets");
  await inspectScene();
  await jump("Style");
  await radio("Style", "Marker").check();
  await jump("Video");
  await download.click();
  assert.equal(exports.length, 0);
  await page.getByRole("button", { name: "Test Starter" }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.waitForFunction(() => document.querySelector(".vc-download")?.getAttribute("aria-haspopup") === null);
  const [file] = await Promise.all([page.waitForEvent("download"), download.click()]);
  assert.equal(await file.failure(), null);
  assert(file.suggestedFilename().endsWith(`-marker-${Math.round(job.seconds)}s-${id.slice(0, 8)}.mp4`));
  assert.deepEqual(exports, [{ id, file: "video.mp4" }]);
  assert.equal((await credits()).balance, 970);
  await jump("Script");
  const remove = script.getByRole("button", { name: "Remove scene 1" });
  for (let i = 6; i > 2; i--) {
    page.once("dialog", dialog => dialog.accept());
    await remove.click();
  }
  assert(await remove.isDisabled());
  assert.match(await remove.innerText(), /at least 2 scenes/);
  assert.equal(await assets.getByRole("listitem").count(), 2);
  assert.equal(await download.count(), 0);
  assert.deepEqual(errors, []);
  assert((await page.request.delete(origin + "/api/lessons/" + id)).ok());
  console.log("PASS Studio scene limits, diagrams, caption sync, playback, stale preview, sandbox credits and MP4 export");
} catch (error) {
  console.error(await page.locator("body").innerText().catch(() => ""), errors);
  throw error;
} finally {
  await browser.close();
}
