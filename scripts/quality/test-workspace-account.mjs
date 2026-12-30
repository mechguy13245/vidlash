// The local server supplies the production build. No account leaves this process.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const origin = process.argv[2];
assert.match(origin ?? "", /^http:\/\/127\.0\.0\.1:\d+$/);
const { chromium, webkit } = createRequire(import.meta.url)("playwright-core");
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    const context = await browser.newContext({ reducedMotion: "reduce", serviceWorkers: "block" });
    const period = { planId: "creator-monthly", planName: "Starter", startsAt: "2026-12-15", endsAt: "2027-01-15" };
    let owner = "first", paid = false, reads = 0, checks = 0, signouts = 0, dialogs = 0, cancellations = 0;
    const errors = [];
    await context.route("**/*", route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin !== origin) return route.abort();
      switch (url.pathname) {
        case "/api/user":
          if (paid) reads++;
          return route.fulfill({ json: { account: {
            draftOwner: owner, email: owner + "@example.invalid", sandbox: false, paid, ledger: [],
            balance: paid ? 1020 : 30, period: paid ? period : null, creditPackIds: paid ? ["credit-10000"] : [],
          } } });
        case "/api/lessons": return route.fulfill({ json: { jobs: [], generation: true } });
        case "/api/billing/status":
          checks++;
          paid = true;
          return route.fulfill({ json: { signedIn: true, current: period, creditBalance: 0, canManage: true } });
        case "/api/billing/portal":
          if (req.method() === "DELETE") cancellations++;
          return route.fulfill({ json: { stopRenewal: true, subscriptionId: "fixture" } });
        case "/auth/signout": {
          if (req.method() !== "POST") return route.abort();
          const ok = ++signouts === 2;
          return route.fulfill({ status: ok ? 200 : 503, json: { ok } });
        }
        case "/login": return route.fulfill({ contentType: "text/html", body: "Signed out" });
        default: return req.method() === "GET" ? route.continue() : route.abort();
      }
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on("pageerror", e => errors.push(e.message));
    page.on("dialog", async dialog => { dialogs++; await dialog.dismiss(); });
    const button = name => page.getByRole("button", { name, exact: true });
    const prompt = page.getByRole("textbox", { name: "Your question" });
    const menu = page.locator("summary").filter({ hasText: "My Account" }).first();
    const load = async target => {
      await Promise.all([target.waitForResponse(origin + "/api/lessons"), target.goto(origin)]);
    };
    await page.clock.install();
    await load(page);
    const credits = button("30 credits, view plans");
    await credits.waitFor();
    // Keep the real offline cookie's owner stable across the server render and
    // the simulated payment. A new owner must discard the first tab's draft.
    owner = await page.evaluate(() => sessionStorage.getItem("vidlash-draft-owner"));
    assert(owner);
    await credits.click();
    const modal = page.getByRole("dialog", { name: "Plans and credits" });
    await modal.getByText("1,020 credits", { exact: true }).waitFor();
    await modal.getByText("Current plan", { exact: true }).waitFor();
    await modal.getByRole("button", { name: "Buy credits" }).waitFor();
    await button("Manage billing").click();
    await button("Manage billing").waitFor();
    await button("Close plans").click();
    await button("Buy more credits").waitFor();
    await button("1,020 credits, view plans").click();
    assert(await button("Manage billing").isEnabled());
    await button("Manage billing").click();
    await button("Manage billing").waitFor();
    await button("Close plans").click();
    assert.deepEqual({ reads, checks, dialogs, cancellations }, { reads: 1, checks: 1, dialogs: 2, cancellations: 0 });

    await prompt.fill("First user's draft");
    await load(page);
    await page.waitForFunction(() => document.querySelector("textarea")?.value === "First user's draft");
    owner = "second";
    await page.clock.fastForward(61000);
    await Promise.all([page.waitForResponse(origin + "/api/user"), page.evaluate(() => window.dispatchEvent(new Event("focus")))]);
    await page.waitForFunction(() => sessionStorage.getItem("vidlash-draft-owner") === "second");
    assert.equal(await prompt.inputValue(), "");
    await prompt.fill("Second user's draft");
    const other = await context.newPage();
    await load(other);
    await menu.click();
    await button("Sign out").click();
    await page.getByRole("alert").filter({ hasText: /sign-out/i }).waitFor();
    assert.equal(await prompt.inputValue(), "Second user's draft");
    assert.equal(signouts, 1);
    await button("Sign out").click();
    await page.waitForURL(origin + "/login");
    await other.getByText("Your browser draft was cleared").waitFor({ timeout: 6000 });
    assert.equal(signouts, 2);
    assert.equal(await page.evaluate(() => sessionStorage.getItem("vidlash-draft")), null);
    assert.deepEqual(errors, []);
    console.log("PASS", engine.name(), "recovered payment, cancellation dismissal, draft reload, owner switch, sign-out failure and two-tab sign-out");
  } finally {
    await browser.close();
  }
}
