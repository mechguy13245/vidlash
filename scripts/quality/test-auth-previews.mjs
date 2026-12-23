// Pass a loopback app using fixture Supabase configuration. This only tests
// reading the auth pages and watching the public media. No form is submitted.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const origin = process.argv[2];
assert.match(origin ?? "", /^http:\/\/127\.0\.0\.1:\d+$/);
const { chromium } = createRequire(import.meta.url)("playwright-core");
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  for (const viewport of [{ width: 1280, height: 810 }, { width: 375, height: 812 }]) {
    const mobile = viewport.width < 600;
    const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile, serviceWorkers: "block" });
    const files = [], external = [], errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origin) {
        external.push(url.origin);
        return route.abort();
      }
      if (url.pathname.endsWith(".mp4")) files.push(url.pathname);
      if (!["GET", "HEAD"].includes(request.method())) return route.abort();
      return route.continue();
    });
    for (const [path, heading, google] of [
      ["/signup", "Create an account", "Sign up with Google"],
      ["/login", "Sign in", "Continue with Google"],
    ]) {
      files.length = 0;
      const res = await page.goto(origin + path);
      assert.equal(res.status(), 200, path);
      await page.getByRole("heading", {name: heading, exact: true}).waitFor();
      await page.getByRole("button", {name: google, exact: true}).waitFor();
      assert.equal(await page.getByRole("textbox", {name: "Email"}).getAttribute("type"), "email");
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "page overflow");
      assert.equal(await page.locator("video[src]").count(), 0, "video downloaded before interaction");
      const previews = page.getByRole("button", {name: /^Watch /});
      assert.equal(await previews.count(), 2);
      const more = page.getByText("More VidLash videos", { exact: true });
      if (mobile) await more.tap();
      else await more.click();
      const ids = ["pizza", "daytime-moon", "0", "barcos", "condensation", "ai", "1", "2", "3"];
      assert.equal(await previews.count(), ids.length);
      assert.equal(files.length, 0, "opening the gallery downloaded a video");
      for (const [index, id] of ids.entries()) {
        const trigger = previews.nth(index);
        if (mobile) await trigger.tap();
        else await trigger.click();
        await page.waitForFunction(() => {
          const video = document.querySelector("dialog[open] video");
          return video?.videoWidth > 0 && video.currentTime > 0 && !video.paused;
        });
        assert.equal(await page.locator("video[src]").count(), 1);
        assert.deepEqual([...new Set(files)].at(-1), "/lesson-previews/" + id + ".mp4");
        if (mobile) await page.getByRole("button", {name: "Close example"}).tap();
        else await page.keyboard.press("Escape");
        await page.waitForFunction(() => !document.querySelector("dialog[open], video[src]"));
      }
      const references = page.getByText("Video format references", {exact: true});
      await references.click();
      assert.equal(await page.locator('a[href^="https://res.cloudinary.com/"]').count(), 8);
    }
    assert.deepEqual(external, []);
    assert.deepEqual(errors, []);
    await page.close();
    console.log("PASS sign-up and sign-in previews at " + viewport.width + "px, with no background video or Cloudinary requests");
  }
} finally {
  await browser.close();
}
