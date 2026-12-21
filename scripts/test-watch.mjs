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
  const errors = [], posts = [], exports = [], ratings = [];
  const job = {
    id: randomUUID(), prompt: "A question", createdAt: new Date().toISOString(), duration: 30,
    captionStyle: "pop", status: "running", stage: "Writing the lesson", progress: 5,
  };
  const jobs = [job];
  let reject = false, loseReply = false, libraryOffline = false, paid = true;
  page.on("pageerror", (error) => errors.push(error.name));
  await page.route("**/*", (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== origin) {
      errors.push("External request");
      return route.abort();
    }
    if (!url.pathname.startsWith("/api/")) return route.continue();
    if (url.pathname === "/api/credits") return route.fulfill({ json: { paid, balance: 250 } });
    if (url.pathname === "/api/exports" && req.method() === "POST") {
      exports.push(req.postDataJSON());
      return route.fulfill({ body: "Fixture export" });
    }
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
    if (req.method() === "PATCH") {
      ratings.push(req.postDataJSON());
      return route.fulfill({ json: req.postDataJSON() });
    }
    if (req.method() === "DELETE") {
      const index = jobs.findIndex(item => url.pathname === "/api/lessons/" + item.id);
      assert(index >= 0);
      jobs.splice(index, 1);
      return route.fulfill({ json: { ok: true } });
    }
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
  await page.getByRole("status").getByText("Writing the script").waitFor();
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
  await reader.getByText(/AI-written/).waitFor();
  await fits();
  const line = reader.locator("[data-scene] p").nth(3);
  const top = () => line.evaluate((element) => element.getBoundingClientRect().top);
  await line.evaluate((element) => element.scrollIntoView({ block: "start" }));
  const before = await top();
  Object.assign(job, { status: "done", progress: 100, seconds: 29.8, sceneStarts: lesson.scenes.map((_, i) => i * 2) });
  await page.locator("h1").getByText(lesson.title).waitFor();
  assert(await summary.evaluate((element) => document.activeElement === element && element.parentElement.open));
  const shift = Math.abs(before - await top());
  assert(shift <= 2, "The reading position shifted by " + shift + "px");
  // "Play from start" stays in document flow after the last scene so it can
  // never cover transcript text; it must be reachable at the end of reading.
  const start = button("Play from start");
  await start.scrollIntoViewIfNeeded();
  assert(await start.evaluate(node => {
    const { top, bottom } = node.getBoundingClientRect();
    return top >= 0 && bottom <= innerHeight;
  }), "Play from start should be reachable at the end of the transcript");
  const lastLine = await reader.locator("[data-scene] p").last().boundingBox();
  assert((await start.boundingBox()).y >= lastLine.y + lastLine.height - 1, "Play from start must not cover the transcript");
  assert.equal(await page.locator("main time").getAttribute("datetime"),
    new Date(Date.parse(job.createdAt) + 7 * 86400_000).toISOString());
  await page.getByText("30 sec · Pop captions", { exact: true }).waitFor();
  assert.equal(posts.length, 0);
  assert.equal(await page.locator("main textarea:visible, main fieldset:visible").count(), 0);
  assert.equal(await button("Edit scene 1").count(), 0);
  await page.getByText(/AI-written/).first().waitFor();
  for (const label of ["Download MP4", "Download transcript", "Download captions (.vtt)"]) await button(label).waitFor();
  assert.equal(await page.locator("a[download]").count(), 0);
  await button("Play scene 3").click();
  await page.waitForFunction(() => {
    const video = document.querySelector("main video");
    return video && !video.paused && video.currentTime >= 4 && document.activeElement === video;
  });
  await start.click();
  await page.waitForFunction(() => {
    const video = document.querySelector("main video");
    const rect = video.getBoundingClientRect();
    return !video.paused && video.currentTime < 2 && document.activeElement === video &&
      rect.top >= 0 && rect.bottom <= innerHeight;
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
  const marker = jobs[0];
  for (const [label, file] of [["Download MP4", "video.mp4"], ["Download transcript", "transcript.txt"], ["Download captions (.vtt)", "captions.vtt"]]) {
    if (file === "captions.vtt") await summary.click();
    const [download] = await Promise.all([page.waitForEvent("download"), button(label).click()]);
    assert.equal(download.suggestedFilename(), `the-answer-marker-captions-30s-${marker.id.slice(0, 8)}.${file.split(".")[1]}`);
    assert.deepEqual(exports.at(-1), { id: marker.id, file });
  }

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
  // "Preparing illustrations" is reported as the scene-planning step.
  await page.getByRole("status").getByText("Planning scenes").waitFor();
  assert.equal(await reader.getAttribute("open"), null);
  Object.assign(jobs[0], { status: "done", progress: 100 });
  await edit.waitFor();
  assert.equal(await reader.getAttribute("open"), null);
  assert.equal(posts.length, 8);

  // A correction is a private script draft until an explicit New version.
  const revision = {
    ...job, id: randomUUID(), parentId: job.id, prompt: "Shorten scene 2", captionStyle: "classic",
    status: "queued", stage: "Waiting to start", progress: 0, queuePosition: 3,
    lesson: { ...lesson, sources: [] },
  };
  jobs.unshift(revision);
  const row = page.locator("main li").filter({ has: page.locator('a[href="#watch/' + revision.id + '"]') });
  const revisionLink = row.getByRole("link");
  await page.goto(origin + "/#watch/" + revision.id);
  await page.getByText("Queued · 2 videos ahead").waitFor();
  await page.getByText(lesson.title, { exact: true }).waitFor();
  await summary.click();
  await button("Edit scene 2").click();
  const script = page.getByLabel("Edit narration");
  const selected = () => script.evaluate(field => field.value.slice(field.selectionStart, field.selectionEnd));
  await page.waitForFunction(() => document.activeElement.id === "revision");
  assert.equal(await selected(), lesson.scenes[1].narration);
  await page.keyboard.insertText("My corrected second scene.");
  const correction = await script.inputValue();
  assert(correction.includes("My corrected second scene."));
  assert.equal(await button("New version").count(), 0);
  await library.click();
  assert.match(await revisionLink.innerText(), /Draft saved/);
  assert.match(await revisionLink.innerText(), /Classic captions/);
  assert.match(await revisionLink.innerText(), /2 videos ahead/);
  await revisionLink.click();
  await button("Edit draft").click();
  assert.equal(await script.inputValue(), correction);
  Object.assign(revision, { status: "done", progress: 100 });
  await button("New version").waitFor();
  assert.equal(await script.inputValue(), correction);
  await page.getByText(/No sources supplied/).waitFor();
  await button("each scene").click();
  assert(await reader.evaluate(node => node.open));
  await button("Inaccurate").click();
  await page.getByLabel("Scene to correct").selectOption("2");
  await page.getByLabel("What’s inaccurate?").fill("The dates are reversed.");
  await button("Correct this scene").click();
  await page.waitForFunction(() => document.activeElement.id === "revision");
  assert.equal(await selected(), lesson.scenes[2].narration);
  assert.equal(await script.inputValue(), correction);
  await page.getByText(/Scene 3 · Inaccurate.*The dates are reversed/).waitFor();
  assert.deepEqual(ratings.at(-1), { feedback: "inaccurate" });
  assert.equal(posts.length, 8);
  await fits();
  paid = false;
  await page.reload();
  await button("Download MP4").click();
  await button("Close plans").click();
  assert.equal(exports.length, 3);
  await library.click();
  assert.match(await revisionLink.innerText(), /Latest/);
  await row.getByRole("button", { name: /^Delete / }).click();
  assert.match(await row.innerText(), /Delete “The answer”.*Other versions stay/);
  await fits();
  await button("Delete").click();
  await revisionLink.waitFor({ state: "detached" });
  await page.locator('a[href="#watch/' + job.id + '"]').waitFor();
  await page.goto(origin + "/#watch/" + revision.id);
  await page.getByText(/deleted, expired.*another browser/).waitFor();
  const unfinished = { ...revision, id: randomUUID(), parentId: undefined, status: "queued", queuePosition: 1 };
  jobs.unshift(unfinished);
  await page.goto(origin + "/#watch/" + unfinished.id);
  await page.getByText("Next in line").waitFor();
  await summary.click();
  await button("Edit scene 1").click();
  await script.fill("Keep my corrected script even if this render fails.");
  Object.assign(unfinished, { status: "failed" });
  await page.getByText("Video unfinished").waitFor();
  assert.equal(await page.getByLabel("Your script").inputValue(), "Keep my corrected script even if this render fails.");
  assert.equal(posts.length, 8);
  loseReply = false;
  await button("Try again").click();
  await edit.waitFor();
  assert.equal(posts.at(-1).notes, "Keep my corrected script even if this render fails.");
  assert.equal(posts.at(-1).prompt, lesson.title);
  assert.deepEqual(errors, []);
  await page.close();
  console.log("PASS", width, "px: queue, reading, playback, draft recovery, corrections, versioned downloads, gates, deletion and retries");
}

try {
  await check(1280, 800);
  await check(320, 640);
} finally {
  await browser.close();
}
