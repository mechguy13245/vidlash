// NODE_PATH=<Playwright node_modules> node scripts/test-studio-session.mjs
// Run the real Studio with fixture snapshots. All requests are intercepted offline.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { build } from "esbuild";

const { chromium, webkit } = createRequire(import.meta.url)("playwright-core");
const origin = "https://fixture.invalid";
const bundle = await build({
  stdin: {
    contents: `
      import { createRoot } from "react-dom/client";
      import Studio from "./components/lessons/lesson-studio";
      const root = createRoot(document.querySelector("#root"));
      window.setAccount = draftOwner => root.render(<Studio publishingEnabled catalog={[]} initialUser={{
        draftOwner, email: draftOwner + "@example.invalid", balance: 500, paid: true,
        period: null, sandbox: false, ledger: [],
      }} />);
      window.setAccount(location.pathname.slice(1));`,
    resolveDir: process.cwd(), loader: "tsx",
  },
  bundle: true, write: false, jsx: "automatic", outdir: "out", loader: { ".css": "local-css" },
  define: { "process.env": "{}", "process.env.NODE_ENV": '"production"' },
  plugins: [{ name: "next-fixtures", setup(builder) {
    builder.onLoad({ filter: /account-form\.tsx$|next\/(image|link)\.js$/ },
      () => ({ contents: "export default () => null" }));
    builder.onLoad({ filter: /next\/navigation\.js$/ },
      () => ({ contents: "export const useRouter = () => ({}), usePathname = () => location.pathname" }));
  } }],
});
const asset = suffix => bundle.outputFiles.find(file => file.path.endsWith(suffix)).text;

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    const context = await browser.newContext({
      offline: true, viewport: { width: 450, height: 800 }, reducedMotion: "reduce", serviceWorkers: "block",
    });
    context.setDefaultTimeout(8000);
    const errors = [];
    context.on("weberror", e => errors.push(e.error().message));
    let linked = true, signouts = 0, authorizations = 0;
    await context.route("**/*", route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origin) return route.abort();
      switch (url.pathname) {
        case "/api/lessons": return route.fulfill({ json: { jobs: [], generation: true } });
        case "/api/social/authorize":
          authorizations++;
          return route.abort();
        case "/api/social":
          if (request.method() === "POST") {
            assert.deepEqual(request.postDataJSON(), { action: "disconnect", platform: "facebook", account: "100" });
            linked = false;
            return route.fulfill({ json: { ok: true } });
          }
          return route.fulfill({ json: {
            available: ["instagram", "facebook"], posts: [],
            accounts: linked ? [{ id: "100", platform: "facebook", name: "Fixture", reconnect: false }] : [],
          } });
        case "/auth/signout": {
          assert.equal(request.method(), "POST");
          assert.equal(request.headers().accept, "application/json");
          const ok = ++signouts === 2;
          return route.fulfill({ status: ok ? 200 : 503, json: { ok } });
        }
        default: return route.fulfill({ contentType: "text/html", body: '<main id="root"></main>' });
      }
    });
    const load = async (page, name) => {
      await page.goto(origin + "/" + name);
      await page.addStyleTag({ content: asset(".css") });
      await page.addScriptTag({ content: asset(".js") });
      await page.waitForFunction(owner => sessionStorage.getItem("vidlash-draft-owner") === owner, name);
    };
    const page = await context.newPage();
    const prompt = page.getByRole("textbox", { name: "Your question" });
    const button = name => page.getByRole("button", { name, exact: true });
    await load(page, "first");
    await prompt.fill("Private question");
    await load(page, "first");
    await page.waitForFunction(() => document.querySelector("textarea")?.value === "Private question");
    await load(page, "second");
    assert.equal(await prompt.inputValue(), "");
    await prompt.fill("Another private question");
    await page.evaluate(() => window.setAccount("third"));
    await page.waitForFunction(() => sessionStorage.getItem("vidlash-draft-owner") === "third");
    assert.equal(await prompt.inputValue(), "");
    await prompt.fill("Third question");
    const other = await context.newPage();
    await load(other, "third");
    await other.getByRole("textbox", { name: "Your question" }).fill("Second tab question");

    await button("Workspace").click();
    await button("Connect Instagram").waitFor();
    await button("Connected accounts").click();
    await button("Disconnect").click();
    await button("Connect Facebook").waitFor();
    assert.equal(authorizations, 0);
    await button("Close connected accounts").click();
    await page.locator("summary").filter({ hasText: "My Account" }).click();
    await button("Sign out").click();
    await page.getByRole("alert").filter({ hasText: /sign-out/i }).waitFor();
    assert.equal(signouts, 1);
    assert.equal(await prompt.inputValue(), "Third question");
    assert.equal(await other.locator("textarea").first().inputValue(), "Second tab question");
    await button("Sign out").click();
    await page.waitForURL(origin + "/login");
    await other.getByText("Your browser draft was cleared").waitFor();
    assert.equal(signouts, 2);
    for (const tab of [page, other]) {
      assert.equal(await tab.evaluate(() => sessionStorage.getItem("vidlash-draft")), null);
    }
    assert.deepEqual(errors, []);
    console.log("PASS", engine.name(), "draft reload and account changes, Facebook controls, sign-out failure and two-tab confirmation");
  } finally {
    await browser.close();
  }
}
