// Optional. With Playwright + Chromium available, run against an isolated offline
// build: node scripts/quality/test-homepage.mjs http://127.0.0.1:<port>
// Only the UI, posters and MP4s come from the server. No real jobs are started.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const origin = process.argv[2];
assert.match(origin ?? "", /^http:\/\/127\.0\.0\.1:\d+$/, "Pass an isolated loopback origin");
const { chromium } = createRequire(import.meta.url)("playwright");
const questions = [
  "How do rainbows form?",
  "Why do we see lightning before we hear thunder?",
  "Why does metal feel colder than wood in the same room?",
  "What makes bread rise?",
];

async function check(page, mobile) {
  const posts = [], videos = [], errors = [];
  let failVideo = false;
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) {
      errors.push("Unexpected external request");
      return route.abort();
    }
    if (url.pathname === "/api/lessons") {
      if (request.method() === "POST") {
        posts.push(request.postDataJSON());
        return route.fulfill({ status: 503, json: {} });
      }
      return route.fulfill({ json: { jobs: [], generation: !mobile } });
    }
    if (url.pathname.endsWith(".mp4")) {
      videos.push(url.pathname);
      if (failVideo) return route.fulfill({ status: 404, body: "" });
    }
    if (request.method() !== "GET" && request.method() !== "HEAD") return route.abort();
    return route.continue();
  });

  const button = (name) => page.getByRole("button", { name, exact: true });
  const activate = (target) => mobile ? target.tap() : target.click();
  const question = page.getByRole("textbox", { name: "Your question" });
  const options = button("Video options");
  const play = page.getByRole("button", { name: /^Watch / });
  const playing = () => page.waitForFunction(() => {
    const video = document.querySelector("dialog[open] video");
    return video?.videoWidth > 0 && video.currentTime > 0 && !video.paused && video.controls;
  });
  const fits = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  await Promise.all([page.waitForResponse(`${origin}/api/lessons`), page.goto(origin)]);
  await question.fill("Why do stars twinkle?");
  await button("Make video").waitFor();
  assert.equal(await options.getAttribute("aria-expanded"), "false");
  assert.equal(await play.count(), questions.length);
  await fits();
  assert.deepEqual(videos, [], "No preview should download on page load");

  for (const [index, prompt] of questions.entries()) {
    const start = videos.length;
    const before = await question.inputValue();
    await activate(play.nth(index));
    await playing();
    assert.equal(await page.locator("video[src]").count(), 1);
    assert.deepEqual([...new Set(videos.slice(start))], [`/lesson-previews/${index}.mp4`]);
    if (index === 0) {
      if (mobile) await activate(button("Close example"));
      else await page.keyboard.press("Escape");
      assert.equal(await question.inputValue(), before);
    } else {
      await activate(button("Use this question"));
      assert.equal(await question.inputValue(), prompt);
      assert(await question.evaluate((field) => field === document.activeElement));
    }
    await page.waitForFunction(() =>
      [...document.querySelectorAll("video")].every((video) => video.paused && !video.hasAttribute("src")),
    );
  }

  failVideo = true;
  await activate(play.first());
  await button("Try again").waitFor();
  failVideo = false;
  await activate(button("Try again"));
  await playing();
  await activate(button("Use this question"));
  assert.equal(await question.inputValue(), questions[0]);
  assert.deepEqual(posts, [], "Previews and topic selection must not submit jobs");
  await question.press("Enter");
  await button("Retry").waitFor();
  assert.equal(posts.length, 1);
  assert.deepEqual({ ...posts[0], id: null }, { prompt: questions[0], duration: 30, captionStyle: "pop", id: null });
  assert.equal(await button("Make video").count(), 0);
  await activate(options);
  await page.getByRole("combobox", { name: "Target length" }).selectOption("60");
  await page.getByRole("radio", { name: "Classic" }).check();
  await activate(button("Use my script"));
  await page.getByRole("textbox", { name: "Narration script" }).fill("First scene.\n\nSecond scene.");
  await activate(button("Ask a question"));
  assert.equal(await question.inputValue(), questions[0]);
  await fits();
  await activate(button("Make video"));
  await button("Retry").waitFor();
  assert.equal(posts.length, 2);
  assert.equal(posts[1].duration, 60);
  assert.equal(posts[1].captionStyle, "classic");
  assert.deepEqual(errors, []);
}

const browser = await chromium.launch();
try {
  for (const viewport of [{ width: 1280, height: 810 }, { width: 375, height: 812 }]) {
    const mobile = viewport.width < 600;
    const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile, serviceWorkers: "block" });
    await check(page, mobile);
    await page.close();
    console.log(`PASS ${viewport.width}px homepage, four examples, recovery, settings and simulated submissions`);
  }
} finally {
  await browser.close();
}
