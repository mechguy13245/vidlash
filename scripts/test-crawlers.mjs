import assert from "node:assert/strict";

const base = process.env.CRAWLER_TEST_URL || "http://127.0.0.1:3046";
const origin = new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://app.vidlash.si").origin;
const options = { headers: { "User-Agent": "Googlebot" }, redirect: "manual" };
const home = await fetch(base + "/", options);
assert.equal(home.status, 200);
assert.equal(home.headers.get("x-robots-tag"), null);
const html = await home.text();
assert.doesNotMatch(html, /<meta name="robots"[^>]*noindex/i);
// With metadataBase set, Next writes the root canonical without a trailing slash.
assert.ok(html.includes(`rel="canonical" href="${origin}/"`) || html.includes(`rel="canonical" href="${origin}"`));
const robotsResponse = await fetch(base + "/robots.txt", options);
assert.equal(robotsResponse.status, 200);
const robots = await robotsResponse.text();
assert.match(robots, /^Allow: \/$/m);
assert.ok(robots.includes("Sitemap: " + origin + "/sitemap.xml"));
for (const prefix of ["/auth/", "/account", "/api/"])
  assert.ok(robots.includes("Disallow: " + prefix));
assert.ok(!robots.includes("Disallow: /studio"));
const studio = await fetch(base + "/studio", options);
assert.equal(studio.status, 308);
assert.equal(new URL(studio.headers.get("location"), base).pathname, "/");
const sitemapResponse = await fetch(base + "/sitemap.xml", options);
assert.equal(sitemapResponse.status, 200);
const sitemap = await sitemapResponse.text();
assert.deepEqual(Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1]), [origin + "/", origin + "/pricing"]);
for (const path of ["/login", "/signup", "/error", "/account", "/auth/confirm"]) {
  const response = await fetch(base + path, options);
  assert.ok(response.status < 400, path + " is unavailable");
  assert.match(response.headers.get("x-robots-tag") || "", /noindex/, path);
}
console.log("PASS Googlebot home, canonical, robots, public sitemap, Studio redirect and five private route exclusions");
