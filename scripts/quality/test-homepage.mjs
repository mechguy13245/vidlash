// Optional. With Playwright + Chromium available, run against an isolated offline
// build: node scripts/quality/test-homepage.mjs http://127.0.0.1:<port>
// Only the UI, posters and MP4s come from the server. No real jobs are started.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const origin = process.argv[2];
assert.match(origin ?? "", /^http:\/\/127\.0\.0\.1:\d+$/, "Pass an isolated loopback origin");
const { chromium } = createRequire(import.meta.url)("playwright-core");
const questions = [
  "How do rainbows form?",
  "A pizza has 8 slices. I eat 3. Show my child a picture of the pizza and how many slices are left.",
  "Why can I see the Moon during the day?",
  "¿Por qué flotan los barcos?",
  "Why does water form on the outside of a cold glass?",
  "What is AI?",
  "Why do we see lightning before we hear thunder?",
  "Why does metal feel colder than wood in the same room?",
  "What makes bread rise?",
];

const ids = ["0", "pizza", "daytime-moon", "barcos", "condensation", "ai", "1", "2", "3"];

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
    if (url.pathname === "/api/credits") return route.fulfill({ json: { paid: false, balance: 30 } });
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
  assert.equal(await page.getByRole("link", { name: "Advanced studio" }).count(), 0);
  const header = page.getByRole("banner");
  const account = header.locator("summary").filter({ hasText: "My Account" });
  const headerBox = await header.boundingBox();
  const accountBox = await account.boundingBox();
  await activate(account);
  await header.getByRole("button", { name: "Manage plan" }).waitFor();
  await activate(account);
  assert(accountBox.x + accountBox.width > headerBox.width * 0.9, "Account link should be at the right edge");
  assert(accountBox.y < 32 && accountBox.height >= 44, "Account link should have a full-sized target at the top");
  const credits = header.getByRole("button", { name: "30 credits, view plans" });
  await activate(credits);
  const plans = page.getByRole("dialog", { name: "Plans and credits" });
  await plans.getByRole("group", { name: "Credit balance" }).getByText("30 credits", { exact: true }).waitFor();
  for (const name of ["Starter", "Business", "Enterprise"]) {
    const action = plans.getByRole("link", { name: "Choose " + name, exact: true });
    assert.equal(await action.getAttribute("href"), "/billing/start?plan=" + name.toLowerCase());
  }
  const mp4Cost = plans.getByText("20 credits", { exact: true });
  assert.equal(await mp4Cost.isVisible(), false);
  await activate(plans.getByText("How credits work", { exact: true }));
  await mp4Cost.waitFor();
  if (mobile) await activate(plans.getByRole("button", { name: "Close plans" }));
  else await page.keyboard.press("Escape");
  await plans.waitFor({ state: "hidden" });
  assert(await credits.evaluate(button => button === document.activeElement));
  const original = "Why do stars twinkle? Explain it with a picture.";
  await question.fill(original);
  await button("Make video").waitFor();
  assert.equal(await options.getAttribute("aria-expanded"), "false");
  assert.equal(await play.count(), 4);
  await fits();
  assert.deepEqual(videos, [], "No preview should download on page load");
  if (!mobile) await page.getByText(/Custom answers are checked by automated review/).waitFor();

  const templates = page.getByRole("group", { name: "Video template", exact: true });
  const classic = templates.getByRole("radio", { name: "Classic template" });
  const story = templates.getByRole("radio", { name: "Story mode template" });
  assert(await classic.isChecked());
  assert.equal(await templates.getByRole("radio").first().getAttribute("value"), "story");
  await activate(button("Preview Classic"));
  await playing();
  await activate(button("Close template preview"));
  await activate(button("Preview Story mode"));
  await playing();
  assert.equal(await page.locator("dialog[open] video").getAttribute("src"), "/template-previews/story.mp4");
  assert(await classic.isChecked(), "Opening a preview should leave the selection alone");
  await activate(button("Use this template"));
  assert(await story.isChecked());
  assert.equal(await question.inputValue(), original);
  await page.reload();
  await page.waitForFunction(() => document.querySelector('input[value="story"]')?.checked);
  assert.equal(await question.inputValue(), original);
  await fits();

  for (const [index, prompt] of questions.entries()) {
    if (index === 4) {
      await activate(page.getByText("More VidLash videos", { exact: true }));
      assert.equal(await play.count(), questions.length);
      await fits();
    }
    const start = videos.length;
    const before = await question.inputValue();
    await activate(play.nth(index));
    await playing();
    assert.equal(await page.locator("video[src]").count(), 1);
    assert.deepEqual([...new Set(videos.slice(start))], [`/lesson-previews/${ids[index]}.mp4`]);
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

  await activate(page.getByText("Video format references", { exact: true }));
  const legacy = page.locator('a[href^="https://res.cloudinary.com/"]');
  assert.equal(await legacy.count(), 8);
  assert(await legacy.first().isVisible());
  await activate(button("Undo question change"));
  assert.equal(await question.inputValue(), original);
  await activate(page.getByText(/more topics with sources/));
  await activate(page.locator("main details section button").first());
  assert.notEqual(await question.inputValue(), original);
  await page.getByText("Includes reading links.").waitFor();
  await page.reload();
  await activate(button("Undo question change"));
  assert.equal(await question.inputValue(), original);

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
  assert.deepEqual({ ...posts[0], id: null }, { prompt: questions[0], template: "story", duration: 30, captionStyle: "pop", id: null });
  assert.equal(await button("Make video").count(), 0);
  await activate(button("Retry"));
  await page.waitForFunction(() => !document.querySelector('input[value="classic"]:disabled'));
  await button("Retry").waitFor();
  assert.deepEqual(posts[1], posts[0], "Retry must preserve both template and request id");
  await activate(classic);
  await activate(options);
  await page.getByRole("combobox", { name: "Target length" }).selectOption("60");
  await page.getByRole("radio", { name: "Classic", exact: true }).check();
  await activate(options);
  await page.getByText(/60 sec · Classic captions/).waitFor();
  await activate(button("Use my script"));
  assert.equal(await templates.count(), 0);
  await page.getByRole("textbox", { name: "Narration script" }).fill("First scene.\n\nSecond scene.");
  await activate(button("Ask a question"));
  assert.equal(await question.inputValue(), questions[0]);
  await fits();
  await activate(button("Make video"));
  await button("Retry").waitFor();
  assert.equal(posts.length, 3);
  assert.equal(posts[2].duration, 60);
  assert.equal(posts[2].template, "classic");
  assert.notEqual(posts[0].id, posts[2].id);
  assert.equal(posts[2].captionStyle, "classic");
  await question.fill("¿Por qué flotan los barcos? Explícalo en español.");
  await page.getByText(/Classic captions · Spanish narration/).waitFor();
  assert(!(await page.locator("main").innerText()).includes("English narration and captions"));
  await question.fill("A");
  assert(await button("Make video").isDisabled());
  for (const abbreviation of ["AI", "UK"]) {
    await question.fill(abbreviation);
    await activate(button("Make video"));
    await button("Retry").waitFor();
    assert.equal(posts.at(-1).prompt, abbreviation);
  }
  assert.deepEqual(errors, []);
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  for (const viewport of [{ width: 1280, height: 810 }, { width: 375, height: 812 }]) {
    const mobile = viewport.width < 600;
    const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile, serviceWorkers: "block" });
    page.setDefaultTimeout(8000);
    await check(page, mobile);
    await page.close();
    console.log(`PASS ${viewport.width}px homepage, account menu, plans, two template previews, nine examples, recovery, settings and simulated submissions`);
  }
} finally {
  await browser.close();
}
