// Run with playwright-core against a local offline build. All checkout requests
// are intercepted. The browser cannot create a session with a real gateway.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const origin = process.argv[2];
assert.match(origin ?? "", /^http:\/\/127\.0\.0\.1:\d+$/, "Pass the offline loopback origin");
const { chromium, webkit } = createRequire(import.meta.url)("playwright-core");
const account = {
  draftOwner: "checkout-fixture", email: null, paid: true, balance: 4990, sandbox: false, ledger: [],
  creditPackIds: ["credit-10000", "credit-50000-1999", "credit-100000-2999"],
  period: { planId: "pro-monthly", startsAt: "2026-01-01", endsAt: "2027-01-01" },
};

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ reducedMotion: "reduce", serviceWorkers: "block" });
    page.setDefaultTimeout(6000);
    const posts = [], errors = [], reads = [];
    let reply;
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/api/billing/checkout" && request.method() === "POST") {
        posts.push(request.postDataJSON().planId);
        return reply(route);
      }
      if (request.method() !== "GET") return route.abort();
      if (url.pathname === "/api/lessons") return route.fulfill({ json: { jobs: [], generation: false } });
      if (url.pathname.startsWith("/api/")) reads.push(url.pathname);
      if (url.pathname === "/api/user") return route.fulfill({ json: { account } });
      if (url.pathname === "/api/billing/status") return route.fulfill({ json: { signedIn: true } });
      if (url.pathname === "/test-checkout") return route.fulfill({ contentType: "text/html", body: "Hosted checkout" });
      return route.continue();
    });
    const button = name => page.getByRole("button", { name, exact: true });
    const picker = page.getByRole("dialog", { name: "Buy more credits" });
    const open = button("Buy more credits");
    const first = picker.getByRole("button", { name: /\$999/ });
    // The offline server may have already rendered a free visitor. Simulate
    // the focus refresh after that user acquired a plan in another tab.
    await page.clock.install();
    await Promise.all([page.waitForResponse(origin + "/api/lessons"), page.goto(origin)]);
    await page.getByRole("button", { name: /credits, view plans/ }).waitFor();
    await page.clock.fastForward(61_000);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await open.waitFor();
    reads.length = 0;
    for (const [width, height] of [[320, 640], [375, 812], [844, 390], [1280, 800]]) {
      await page.setViewportSize({ width, height });
      await open.click();
      await picker.getByText("4,990 credits available").waitFor();
      assert.equal(await picker.locator("article").count(), 3);
      assert(await picker.evaluate(el => el.scrollWidth <= el.clientWidth));
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert(await first.evaluate(el => el.offsetHeight >= 44));
      await page.keyboard.press("Escape");
      await picker.waitFor({ state: "hidden" });
    }
    assert.deepEqual(reads, [], "Opening credit packs must reuse the workspace snapshot");
    assert.deepEqual(posts, []);

    await open.click();
    let release;
    const held = new Promise(resolve => { release = resolve; });
    const success = route => route.fulfill({ status: 201, json: { url: origin + "/test-checkout" } });
    reply = async route => { await held; await success(route).catch(() => {}); };
    const sent = page.waitForRequest(r => r.method() === "POST");
    await first.evaluate(el => { el.click(); el.click(); });
    await sent;
    await picker.getByRole("button", { name: "Opening checkout" }).waitFor();
    assert.equal(await picker.locator("article button:disabled").count(), 3);
    await page.keyboard.press("Escape");
    await picker.waitFor({ state: "hidden" });
    release();
    await open.click();
    await first.waitFor();
    assert.deepEqual(posts, ["credit-10000"], "Repeated clicks must send one request");
    assert.equal(page.url(), origin + "/");

    reply = route => route.fulfill({ status: 503, json: { error: "Try again in a moment." } });
    await picker.getByRole("button", { name: /\$1,999/ }).click();
    await picker.getByRole("alert").filter({ hasText: "Try again in a moment." }).waitFor();
    assert(await first.isEnabled());
    reply = success;
    const largestPack = picker.getByRole("article", { name: "100,000 credits" });
    await largestPack.getByRole("button", { name: "Buy 100,000 credits for $2,999" }).click();
    await page.waitForURL(origin + "/test-checkout");
    await page.goBack();
    await page.reload();
    assert.deepEqual(posts, ["credit-10000", "credit-50000-1999", "credit-100000-2999"]);
    await page.goto(origin + "/billing/start?plan=credit-10000");
    await button("Continue to checkout").waitFor();
    await page.reload();
    await button("Continue to checkout").waitFor();
    assert.equal(posts.length, 3, "A direct pack link must not auto-submit");
    for (const name of ["Starter", "Business", "Enterprise"]) {
      await page.goto(origin + "/pricing");
      await button("Get started with " + name).click();
      await page.waitForURL(origin + "/test-checkout");
      assert.equal(posts.at(-1), name.toLowerCase());
    }
    assert.equal(posts.length, 6);

    await page.setViewportSize({ width: 1280, height: 812 });
    await page.goto(origin);
    await page.getByRole("button", { name: /credits, view plans/ }).waitFor();
    await page.clock.fastForward(61_000);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await open.waitFor();
    await page.getByRole("button", { name: /credits, view plans/ }).click();
    const switcher = page.getByRole("dialog", { name: "Plans and credits" });
    await switcher.getByRole("button", { name: "Monthly plans" }).click();
    await switcher.getByText("Current plan", { exact: true }).waitFor();
    assert.equal(await button("Choose Business").count(), 0);
    await button("Choose Enterprise").click();
    await page.waitForURL(origin + "/test-checkout");
    assert.deepEqual(posts.slice(6), ["enterprise"]);

    // Pricing is already in the workspace. A slow reconciliation must not
    // delay the options or force another click before starting checkout.
    await page.route("**/api/user", route => route.continue());
    for (const [width, name] of [[1280, "Starter"], [375, "Business"]]) {
      const before = posts.length;
      await page.setViewportSize({ width, height: 812 });
      await page.goto(origin);
      if (width < 1000) await button("Workspace").click();
      let resume;
      const waiting = new Promise(resolve => { resume = resolve; });
      await page.route("**/api/billing/status", async route => {
        await waiting;
        await route.fulfill({ json: { signedIn: true, current: null } }).catch(() => {});
      }, { times: 1 });
      try {
        await button("Get a subscription").click();
        const plans = page.getByRole("dialog", { name: "Plans and credits" });
        await plans.getByRole("button", { name: "Choose Starter" }).waitFor();
        assert.equal(await plans.getByRole("button", { name: /^Choose / }).count(), 3);
        assert.equal(posts.length, before);
        await button("Choose " + name).click();
        await page.waitForURL(origin + "/test-checkout");
        assert.deepEqual(posts.slice(before), [name.toLowerCase()]);
      } finally {
        resume();
      }
    }
    console.log("PASS", engine.name(), "desktop and mobile sidebar to plans, then one checkout request with billing status held");
    assert.deepEqual(errors, []);
    console.log("PASS", engine.name(), "instant picker, mobile, duplicate click, dismissal, retry, Back, reload and plan selection");
  } finally {
    await browser.close();
  }
}
