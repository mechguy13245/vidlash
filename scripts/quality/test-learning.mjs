// Real HTTP renders and paid-file exports with a disposable local account.
// Run against a built offline server, VIDLASH_TEST_BILLING=1 and an empty data dir.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { RenderInternals } from "@remotion/renderer";

const url = process.argv[2] ?? "";
assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/);
assert.notEqual(new URL(url).port, "3001");
const health = await (await fetch(url + "/api/health", {redirect: "error"})).json();
assert(health.offline && health.store === "memory" && health.lessonWriter === "scripts-and-examples");
const root = await mkdtemp(path.join(process.env.JOURNEY_DIR || tmpdir(), "learning-"));
console.log(root);
const library = await fetch(url + "/api/lessons", {redirect: "error"});
const cookie = library.headers.get("set-cookie").split(";")[0];

async function api(route, data, expected = 200) {
  const response = await fetch(url + "/api/" + route, {
    method: data ? "POST" : "GET", redirect: "error", signal: AbortSignal.timeout(30000),
    headers: { cookie, "Content-Type": "application/json", "Idempotency-Key": randomUUID() },
    body: JSON.stringify(data),
  });
  if (response.status !== expected) assert.fail(route + " " + response.status + " " + (await response.text()).slice(0, 160));
  return response;
}
const get = async (route) => (await api(route)).json();
const credits = await get("credits");
assert(credits.sandbox && !credits.paid);
await api("credits/checkout", {simulate: true, planId: "pro-monthly"});
assert((await get("credits")).paid);

function media(type, args) {
  const bin = RenderInternals.getExecutablePath({type, logLevel: "error", binariesDirectory: null, indent: false});
  const dir = path.dirname(bin);
  return execFileSync(bin, ["-v", "error", ...args], {
    env: { DYLD_LIBRARY_PATH: dir, LD_LIBRARY_PATH: dir }, timeout: 60000, maxBuffer: 8 * 1024 * 1024,
  });
}
const soundtrack = file => media("ffmpeg", ["-i", file, "-map", "0:a", "-c:a", "copy", "-f", "adts", "-"]);

async function make(name, prompt, params = {}) {
  const id = randomUUID();
  await api("lessons", {id, prompt, duration: 30, ...params}, 202);
  const deadline = Date.now() + 240000;
  let job;
  do {
    await delay(500);
    job = (await get("lessons/" + id)).job;
    if (job.status === "failed") assert.fail(job.error);
  } while (job.status !== "done" && Date.now() < deadline);
  assert.equal(job.status, "done");
  const exportFile = async file => Buffer.from(await (await api("exports", {id, file})).arrayBuffer());
  const file = path.join(root, name + ".mp4");
  const mp4 = await exportFile("video.mp4");
  await writeFile(file, mp4);
  const vtt = (await exportFile("captions.vtt")).toString();
  const transcript = (await exportFile("transcript.txt")).toString().trim();
  assert.equal(transcript, job.lesson.scenes.map(s => s.narration).join("\n\n"));
  assert.equal(vtt.trim().split("\n\n").slice(1).map(c => c.split("\n")[1]).join(" "), transcript.replaceAll("\n\n", " "));
  await writeFile(path.join(root, name + ".vtt"), vtt);
  await writeFile(path.join(root, name + ".json"), JSON.stringify(job, null, 2));
  const { streams } = JSON.parse(media("ffprobe", ["-show_streams", "-of", "json", file]));
  const audio = streams.find(s => s.codec_type === "audio"), video = streams.find(s => s.codec_type === "video");
  assert.deepEqual([video.codec_name, video.width, video.height, video.avg_frame_rate], ["h264", 1080, 1920, "30/1"]);
  assert.deepEqual([audio.codec_name, audio.sample_rate, audio.channels], ["aac", "48000", 2]);
  assert(Math.abs(Number(video.duration) - Number(audio.duration)) <= .075);
  assert.equal(job.sceneStarts.length, job.lesson.scenes.length);
  media("ffmpeg", ["-xerror", "-i", file, "-map", "0:v", "-map", "0:a", "-c:v", "rawvideo", "-c:a", "pcm_s16le", "-f", "null", "-"]);
  console.log("PASS", name, job.seconds + "s", "decode, transcript, captions, audio and video duration");
  return { job, file, vtt, transcript };
}

const pizza = await make("pizza", "A pizza has 8 slices. I eat 3. Show my child a picture of the pizza and how many slices are left.");
assert.match(pizza.transcript, /Eight minus three is five\. Five slices are left\.$/);
assert.equal(pizza.job.lesson.scenes.at(-1).visual, "pizza|8|3|check");
const moon = await make("daytime-moon", "Why can I see the Moon during the day? Explain it to a 9-year-old with a simple drawing.", { captionStyle: "marker" });
assert.match(moon.transcript, /horizon[\s\S]*reflects[\s\S]*stands out/);
const boat = await make("barcos", "¿Por qué flotan los barcos? Explícalo en español.", { captionStyle: "classic" });
assert.match(boat.transcript, /en reposo, el empuje equilibra su peso/);
assert(boat.job.lesson.scenes.every(s => s.visual.startsWith("boat|es|")));
const longBoat = await make("barcos-60", "¿Por qué flotan los barcos?", { duration: 60, captionStyle: "classic" });
assert(Math.abs(longBoat.job.seconds - 60) <= 6);
const notes = "Why do water droplets appear on the outside of a cold glass?\nWater vapor in the air cools when it touches the glass and turns into liquid drops.";
const before = await make("original-glass", "Condensation on a cold glass", {notes});
const cost = (await get("credits")).balance;
await api("lessons", {id: randomUUID(), parentId: before.job.id, prompt: "Draw a purple dinosaur in scene 2."}, 422);
assert.equal((await get("credits")).balance, cost);
const after = await make("condensation", "Show the droplets forming on a cold glass in scene 2.", {parentId: before.job.id, duration: 60});
assert.equal(after.job.visualOnly, true);
assert.equal(after.transcript, notes.replace("\n", "\n\n"));
assert.equal(after.job.lesson.scenes[1].visual, "glass|en|close");
assert.deepEqual(after.job.lesson.scenes[0], before.job.lesson.scenes[0]);
assert.deepEqual(after.job.sceneStarts, before.job.sceneStarts);
assert.equal(after.vtt, before.vtt);
assert.equal(after.job.seconds, before.job.seconds);
assert(soundtrack(before.file).equals(soundtrack(after.file)));
const frame = file => media("ffmpeg", ["-ss", String(before.job.seconds - 1), "-i", file, "-frames:v", "1", "-c:v", "png", "-f", "image2pipe", "-"]);
assert(!frame(before.file).equals(frame(after.file)));
console.log("PASS unsupported drawing free, visual revision changes pixels with identical AAC, cues and timing");
const moonNotes = "The Moon can be above our horizon during the day.\nSunlight reflects from the Moon toward our eyes.";
const originalMoon = await make("original-moon", "A daytime Moon", { notes: moonNotes });
const drawnMoon = await make("drawn-moon", "Draw the Moon above the horizon and explain reflected sunlight in the picture. Keep the original script unchanged.", { parentId: originalMoon.job.id, duration: 60 });
assert.equal(drawnMoon.job.visualOnly, true);
assert.equal(drawnMoon.transcript, originalMoon.transcript);
assert.equal(drawnMoon.vtt, originalMoon.vtt);
assert.deepEqual(drawnMoon.job.sceneStarts, originalMoon.job.sceneStarts);
assert.equal(drawnMoon.job.seconds, originalMoon.job.seconds);
assert(soundtrack(drawnMoon.file).equals(soundtrack(originalMoon.file)));
assert.equal(drawnMoon.job.lesson.scenes[1].visual, "moon|en|horizon");
const moonFrame = file => media("ffmpeg", ["-ss", String(originalMoon.job.seconds - 1), "-i", file, "-frames:v", "1", "-c:v", "png", "-f", "image2pipe", "-"]);
assert(!moonFrame(drawnMoon.file).equals(moonFrame(originalMoon.file)));
console.log("PASS Moon drawing preserves supplied narration, AAC, captions and timing while changing pixels");
const ai = await make("ai", "AI", { captionStyle: "marker" });
assert.match(ai.transcript, /artificial intelligence/i);
assert.equal((await get("credits")).balance, credits.balance + 4990 - 9 * (30 + 20 + 1 + 1));
console.log("PASS 9 start charges, 9 master exports and 18 text exports");
