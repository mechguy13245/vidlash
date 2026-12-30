// Run against an isolated offline build with VIDLASH_LESSON_MODEL=off, VIDLASH_TEST_BILLING=1 and a
// temporary VIDLASH_DATA_DIR. Each viewport creates two real renders and
// deletes just those videos. Use a fresh directory in case a check fails.
// NODE_PATH=<playwright node_modules> CHROME_PATH=<browser executable> \
//   node scripts/quality/test-journey.mjs http://127.0.0.1:<port> [desktop|mobile]
// Set JOURNEY_DIR to an existing directory to keep screenshots and downloads.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { RenderInternals } from "@remotion/renderer";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const origin = process.argv[2];
assert.match(origin ?? "", /^http:\/\/127\.0\.0\.1:\d+$/);
assert.notEqual(new URL(origin).port, "3001", "Use an isolated offline test build");
assert([undefined, "desktop", "mobile"].includes(process.argv[3]));
const output = await mkdtemp(path.join(process.env.JOURNEY_DIR || tmpdir(), "journey-"));

function run(type, args) {
  const command = RenderInternals.getExecutablePath({ type, binariesDirectory: null, logLevel: "error", indent: false });
  const dir = path.dirname(command);
  return execFileSync(command, ["-v", "error", ...args], {
    env: { DYLD_LIBRARY_PATH: dir, LD_LIBRARY_PATH: dir },
    timeout: 30000,
    maxBuffer: 4 * 1024 * 1024,
  });
}

function verify(mp4) {
  const { streams } = JSON.parse(run("ffprobe", ["-show_streams", "-of", "json", mp4]));
  const video = streams.find(s => s.codec_type === "video");
  const audio = streams.find(s => s.codec_type === "audio");
  assert.deepEqual([video.codec_name, video.width, video.height, video.avg_frame_rate], ["h264", 1080, 1920, "30/1"]);
  assert.deepEqual([audio.codec_name, audio.sample_rate, audio.channels], ["aac", "48000", 2]);
  assert(Math.abs(Number(video.duration) - 30) <= 2);
  assert(Math.abs(Number(video.duration) - Number(audio.duration)) <= .075);
  // The bundled FFmpeg omits the null muxer's default wrapped_avframe encoder.
  run("ffmpeg", [
    "-xerror", "-i", mp4, "-map", "0:v", "-map", "0:a",
    "-c:v", "rawvideo", "-c:a", "pcm_s16le", "-f", "null", "-",
  ]);
  const aac = run("ffmpeg", ["-i", mp4, "-map", "0:a", "-c:a", "copy", "-f", "adts", "-"]);
  assert(aac.length > 1024);
  console.log("decoded", path.basename(mp4), video.duration, audio.duration, video.nb_frames, "frames", aac.length, "AAC bytes");
  return { duration: video.duration, aac };
}

async function journey(browser, width, height, question) {
  const mobile = width < 600;
  const page = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, serviceWorkers: "block" });
  page.setDefaultTimeout(10000);
  const errors = [], submissions = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (res) => { if (res.status() >= 400) errors.push([new URL(res.url()).pathname, res.status()]); });
  await page.route("**/*", route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== origin) {
      errors.push("external request " + url.origin);
      return route.abort();
    }
    if (req.method() === "POST" && url.pathname === "/api/lessons") submissions.push(req.postDataJSON());
    return route.continue();
  });
  const exact = name => ({ name, exact: true });
  const button = name => page.getByRole("button", exact(name));
  const link = name => page.getByRole("link", exact(name));
  const activate = loc => mobile ? loc.tap() : loc.click();
  const click = name => activate(button(name));
  const reader = page.locator("#video-transcript");
  const summary = reader.locator("summary");
  const scene = reader.locator("[data-scene] p");
  const fits = async name => {
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + " overflow");
    if (process.env.JOURNEY_DIR) await page.screenshot({ path: path.join(output, width + "-" + name + ".png") });
  };
  const download = async (label, version, ext) => {
    const [file] = await Promise.all([page.waitForEvent("download"), activate(button(label))]);
    assert.equal(path.extname(file.suggestedFilename()), "." + ext);
    const location = path.join(output, width + "-v" + version + "." + ext);
    await file.saveAs(location);
    return location;
  };
  const read = async () => {
    await page.getByText("Read while you wait").waitFor();
    await activate(summary);
    await scene.first().waitFor();
    assert((await scene.count()) >= 3);
    return scene.allTextContents();
  };
  const done = async () => {
    await page.locator("main video, main h1:text-is('Video unfinished')").waitFor({ timeout: 180000 });
    assert.equal(await page.locator("main video").count(), 1, await page.locator("main").innerText());
    assert(await reader.evaluate(el => el.open));
    await page.getByText("Scenes and captions", { exact: true }).waitFor();
  };
  const play = async () => {
    await click("Play scene 3");
    await page.waitForFunction(() => {
      const v = document.querySelector("main video");
      // The watermarked preview plays, never the 1080-wide master.
      return v && !v.paused && v.currentTime > 4 && v.videoWidth > 0 && v.videoWidth < 1080 && v.readyState >= 3;
    });
    console.log(width, "playing scene 3 at", await page.locator("main video").evaluate(v => v.currentTime));
  };
  const files = async version => {
    const mp4 = await download("Download MP4", version, "mp4");
    const vtt = await readFile(await download("Download captions (.vtt)", version, "vtt"), "utf8");
    const transcript = await readFile(await download("Download transcript", version, "txt"), "utf8");
    assert(vtt.startsWith("WEBVTT") && vtt.includes("-->"));
    for (const line of await scene.allTextContents()) assert(transcript.includes(line));
    return { mp4, vtt, transcript, ...verify(mp4) };
  };

  try {
    const [initial] = await Promise.all([page.waitForResponse(origin + "/api/lessons"), page.goto(origin)]);
    const data = await initial.json();
    assert.equal(data.generation, false);
    assert.deepEqual(data.jobs, []);
    await fits("home");
    if (mobile) await activate(page.getByText("More VidLash videos", {exact:true}));
    await click("Watch " + question);
    await page.waitForFunction(() => {
      const v = document.querySelector("dialog[open] video");
      return v && !v.paused && v.currentTime > .15 && v.videoWidth > 0;
    });
    await fits("preview");
    await click("Use this question");
    assert.equal(await page.getByLabel("Your question").inputValue(), question);
    assert.equal(submissions.length, 0);
    const start = Date.now();
    await click("Make video");
    const lines = await read();
    console.log(width, "reader opened at", (Date.now() - start)/1000, "seconds", lines.length, "scenes");
    await fits("read");
    await page.reload();
    assert.deepEqual(await read(), lines);
    await scene.nth(2).evaluate(el => el.scrollIntoView({ block: "start" }));
    const top = () => scene.nth(2).evaluate(el => el.getBoundingClientRect().top);
    const before = await top();
    await done();
    const shift = await top() - before;
    console.log(width, "ready in", (Date.now() - start)/1000, "seconds, scene 3 moved", shift, "px");
    assert(Math.abs(shift) <= 2, "The reading position shifted by " + shift + "px");
    await fits("ready");
    assert.deepEqual(await scene.allTextContents(), lines);
    await play();
    await fits("play");
    await click("Download MP4");
    await page.getByRole("dialog", { name: "Choose a subscription" }).waitFor();
    await click("Close credit prompt");
    await button("0 credits, view plans").click();
    const billing = page.getByRole("dialog", { name: "Plans and credits" });
    await billing.waitFor();
    await fits("plans");
    assert.equal(await page.locator('a[download]').count(), 0);
    await click("Test Starter");
    await billing.waitFor({ state: "hidden" });
    const first = await files(1);
    // 30 welcome credits spent on the idea, then a 990-credit test Starter month,
    // minus the MP4 (20), captions (1) and transcript (1).
    await button("968 credits, view plans").waitFor();
    await click("Helpful");
    await page.getByText("Saved", { exact: true }).waitFor();
    await page.reload();
    await button("Helpful").waitFor();
    assert.equal(await button("Helpful").getAttribute("aria-pressed"), "true");
    await click("Edit video");
    await activate(page.getByRole("radio", exact("Marker")));
    await fits("edit");
    await page.reload();
    await page.getByText("Draft saved").waitFor();
    await click("Edit video");
    assert(await page.getByRole("radio", exact("Marker")).isChecked());
    const revision = Date.now();
    await click("New version");
    assert.deepEqual(await read(), lines);
    assert.equal(submissions.length, 2);
    const [original, updated] = submissions;
    assert.equal(updated.parentId, original.id);
    assert.equal(updated.captionOnly, true);
    assert.equal(updated.captionStyle, "marker");
    await done();
    console.log(width, "restyled in", (Date.now() - revision)/1000, "seconds");
    await play();
    await fits("revised");
    const second = await files(2);
    // A caption-style-only version costs 5 credits; the files cost 22 again.
    await button("941 credits, view plans").waitFor();
    assert.equal(first.duration, second.duration);
    assert.equal(first.vtt, second.vtt);
    assert.equal(first.transcript, second.transcript);
    assert(first.aac.equals(second.aac));
    assert(!(await readFile(first.mp4)).equals(await readFile(second.mp4)));
    await activate(link("Previous version"));
    await page.locator('[aria-label="Version 1"][aria-current="page"]').waitFor();
    assert.equal(await button("Helpful").getAttribute("aria-pressed"), "true");
    await click("Clear feedback");
    await page.getByText("Cleared", { exact: true }).waitFor();
    if (mobile) await click("Workspace");
    await activate(page.getByRole("navigation", { name: "Workspace" }).getByRole("link", exact("My videos")));
    await page.getByRole("heading", exact("My videos")).waitFor();
    await page.waitForFunction(() => {
      const posters = [...document.querySelectorAll("main li img")];
      return posters.length === 2 && posters.every(img => img.complete && img.naturalWidth > 0);
    });
    await fits("library");
    for (const id of [updated.id, original.id]) {
      const row = page.locator("main li").filter({ has: page.locator('a[href="#watch/' + id + '"]') });
      const remove = row.getByRole("button", { name: /^Delete / });
      await activate(remove);
      await click("Cancel");
      await activate(remove);
      await click("Delete");
      await row.waitFor({ state: "detached" });
    }
    await page.reload();
    await page.getByText("No videos yet").waitFor();
    assert.equal(submissions.length, 2);
    assert.deepEqual(errors, []);
    console.log("PASS", width, "two videos, captions, transcript, feedback, cleanup");
  } catch (e) {
    console.error(width, await page.locator("main").innerText().catch(() => ""), errors);
    if (process.env.JOURNEY_DIR) await page.screenshot({ path: path.join(output, width + "-error.png") });
    throw e;
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  console.log(output);
  if (process.argv[3] !== "mobile") await journey(browser, 1280, 810, "How do rainbows form?");
  if (process.argv[3] !== "desktop") await journey(browser, 360, 740, "What makes bread rise?");
} finally {
  await browser.close();
  if (!process.env.JOURNEY_DIR) await rm(output, { recursive: true, force: true });
}
