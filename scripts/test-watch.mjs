// Run against a fresh, offline loopback instance. All lesson routes are fixtures.
// NODE_PATH=<Playwright node_modules> CHROME_PATH=<Chromium executable> \
//   node scripts/test-watch.mjs http://127.0.0.1:<port>
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const { origin, hostname, protocol } = new URL(process.argv[2]);
assert(protocol === "http:" && hostname === "127.0.0.1");
const mp4 = fileURLToPath(new URL("../public/lesson-previews/0.mp4", import.meta.url));
const lesson = {
  title: "The answer",
  mode: "generated",
  sources: ["https://example.org/reading"],
  scenes: Array.from({ length: 8 }, (_, index) => ({
    heading: "Part " + (index + 1),
    narration: "A line of narration for the reader. ".repeat(4) + (index + 1),
  })),
};
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });

async function check(width, height) {
  const page = await browser.newPage({ viewport: { width, height }, serviceWorkers: "block" });
  page.setDefaultTimeout(8000);
  const errors = [], posts = [];
  const job = {
    id: randomUUID(), prompt: "A question", createdAt: new Date().toISOString(), duration: 30,
    captionStyle: "pop", status: "running", stage: "Writing the lesson", progress: 5,
  };
  const jobs = [job];
  let reject = false, loseReply = false, libraryOffline = false;
  page.on("pageerror", (error) => errors.push(error.name));
  await page.route("**/*", (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== origin) {
      errors.push("External request");
      return route.abort();
    }
    if (!url.pathname.startsWith("/api/")) return route.continue();
    if (url.pathname === "/api/credits") return route.fulfill({ json: { paid: true, balance: 250 } });
    if (url.pathname === "/api/lessons") {
      if (req.method() === "GET") {
        if (libraryOffline) return route.abort();
        return route.fulfill({ json: { jobs, generation: true } });
      }
      if (req.method() === "POST") {
        const data = req.postDataJSON();
        posts.push(data);
        if (reject) return route.fulfill({ status: 503, json: { error: "internal" } });
        const created = { ...job, ...data };
        jobs.unshift(created);
        if (loseReply) {
          Object.assign(created, { status: "running", stage: "Preparing illustrations", progress: 25 });
          return route.abort();
        }
        return route.fulfill({ json: { job: created } });
      }
    }
    if (req.method() === "PATCH") return route.fulfill({ json: req.postDataJSON() });
    if (url.pathname.endsWith("/video.mp4")) return route.fulfill({ path: mp4, contentType: "video/mp4" });
    if (/^\/api\/examples\/|\/poster.jpg$/.test(url.pathname)) return route.fulfill({ status: 204 });
    errors.push("Unexpected API request");
    return route.abort();
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const edit = button("Edit video");
  const reader = page.locator("#video-transcript");
  const summary = reader.locator("summary");
  const library = page.getByRole("navigation", { name: "Video tools" }).getByRole("link", { name: /My videos/ });
  const fits = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  await page.goto(origin + "/#watch/" + job.id);
  await page.getByText("Writing script").waitFor();
  assert.equal(await reader.count(), 0);
  Object.assign(job, { lesson, stage: "Recording narration", progress: 50 });
  await page.getByText("Read while you wait").waitFor();
  assert.equal(await reader.locator("p:visible").count(), 0);
  assert(!(await page.locator("main").innerText()).includes(lesson.title));
  await library.click();
  await page.getByRole("heading", { name: "My videos", exact: true }).waitFor();
  assert(!(await page.locator("main").innerText()).includes(lesson.title));
  await page.locator('a[href="#watch/' + job.id + '"]').click();
  await page.reload();
  await summary.press("Enter");
  await reader.getByText(/Unverified/).waitFor();
  await fits();
  const line = reader.locator("[data-scene] p").nth(3);
  const top = () => line.evaluate((element) => element.getBoundingClientRect().top);
  await line.evaluate((element) => element.scrollIntoView({ block: "start" }));
  const before = await top();
  Object.assign(job, { status: "done", progress: 100, sceneStarts: lesson.scenes.map((_, i) => i * 2) });
  await page.locator("h1").getByText(lesson.title).waitFor();
  assert(await summary.evaluate((element) => document.activeElement === element && element.parentElement.open));
  const shift = Math.abs(before - await top());
  assert(shift <= 2, "The reading position shifted by " + shift + "px");
  assert.equal(posts.length, 0);
  assert.equal(await page.locator("main textarea:visible, main fieldset:visible").count(), 0);
  assert.equal(await button("Edit scene 1").count(), 0);
  await page.getByText(/Check (the )?facts/).waitFor();
  for (const label of ["Download MP4", "Download transcript", "Download captions (.vtt)"]) await button(label).waitFor();
  assert.equal(await page.locator("a[download]").count(), 0);
  await button("Play scene 3").click();
  await page.waitForFunction(() => {
    const video = document.querySelector("main video");
    return video && !video.paused && video.currentTime >= 4 && document.activeElement === video;
  });
  await fits();
  await edit.click();
  assert(await page.locator("main video").evaluate((video) => video.paused));
  await button("Edit scene 3").click();
  await page.waitForFunction(() => document.activeElement.id === "revision" && document.activeElement.selectionStart > 0);
  await page.getByLabel("Edit narration").fill("A saved edit.");
  await page.reload();
  await page.getByText("Draft saved").waitFor();
  assert.equal(await reader.getAttribute("open"), null);
  await edit.click();
  assert.equal(await page.getByLabel("Edit narration").inputValue(), "A saved edit.");
  await fits();

  reject = true;
  await button("New version").click();
  await button("Retry").waitFor();
  assert.equal(await button("New version").count(), 0);
  await library.click();
  await page.getByRole("heading", { name: "My videos", exact: true }).waitFor();
  assert.equal(await button("Retry").count(), 0);
  await page.locator('a[href="#watch/' + job.id + '"]').click();
  await button("Retry").waitFor();
  await page.reload();
  reject = false;
  await button("Retry").click();
  await page.getByRole("link", { name: "Previous version" }).waitFor();
  assert.equal(posts.length, 2);
  assert.deepEqual(posts[0], posts[1]);
  await page.getByRole("link", { name: "Version 1" }).click();
  await page.locator('[aria-label="Version 1"][aria-current="page"]').waitFor();
  await button("Helpful").click();
  await page.getByText("Saved", { exact: true }).waitFor();
  await page.getByText(/Related reading/).click();
  await page.getByRole("link", { name: /example.org/ }).waitFor();
  await edit.click();
  await page.getByRole("radio", { name: "Marker", exact: true }).check();
  await button("New version").click();
  await page.getByRole("link", { name: "Previous version" }).waitFor();
  assert.equal(posts[2].captionOnly, true);
  assert.equal(posts[2].notes, undefined);
  assert.equal(posts[2].parentId, job.id);

  const failed = { ...job, id: randomUUID(), status: "failed", error: "internal" };
  jobs.unshift(failed);
  await page.goto(origin + "/#watch/" + failed.id);
  await page.getByLabel("Your prompt").fill("A corrected question");
  await page.reload();
  reject = true;
  await button("Try again").click();
  await button("Retry").waitFor();
  assert.equal(await button("Try again").count(), 0);
  reject = false;
  await button("Retry").click();
  await edit.waitFor();
  assert.equal(posts[3].prompt, "A corrected question");
  assert.deepEqual(posts[3], posts[4]);
  assert.notEqual(posts[3].id, failed.id);
  await page.getByRole("link", { name: "New video" }).click();
  await page.getByLabel("Your question").fill("Another question");
  reject = true;
  await button("Make video").click();
  await button("Retry").waitFor();
  assert.equal(await button("Make video").count(), 0);
  libraryOffline = true;
  await page.reload();
  await page.getByText(/Couldn’t connect/).waitFor();
  reject = false;
  libraryOffline = false;
  await button("Retry").click();
  await edit.waitFor();
  assert.equal(posts.length, 7);
  assert.deepEqual(posts[5], posts[6]);

  // A lost response after acceptance must resolve through the library read,
  // without a duplicate POST or a forced reveal of the lesson.
  loseReply = true;
  await page.getByRole("link", { name: "New video" }).click();
  await page.getByLabel("Your question").fill("A final question");
  await button("Make video").click();
  await page.getByText("Preparing illustrations").waitFor();
  assert.equal(await reader.getAttribute("open"), null);
  Object.assign(jobs[0], { status: "done", progress: 100 });
  await edit.waitFor();
  assert.equal(await reader.getAttribute("open"), null);
  assert.equal(posts.length, 8);
  assert.deepEqual(errors, []);
  await page.close();
  console.log("PASS", width, "px: waiting, reading, playback, edits, versions, feedback, reload and retries");
}

try {
  await check(1280, 800);
  await check(320, 640);
} finally {
  await browser.close();
}
