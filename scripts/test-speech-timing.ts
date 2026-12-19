/** Speech fitting and timing-icon checks. Uses the local system voice when available; no network. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { diagram } from "../lib/lessons/art-diagrams";
import { FPS, fasterProfile, recordVoices, type Profile } from "../lib/lessons/media-speech";
import type { Lesson } from "../lib/lessons/types";

let checks = 0;
const say = (rate: number, voice = "Samantha"): Profile =>
  ({ command: "/usr/bin/say", settings: ["-v", voice, "-r", String(rate), "--data-format=LEI16@24000"], output: "-o" });
const espeak = (wpm: number, voice = "en-us"): Profile =>
  ({ command: "espeak-ng", settings: ["-v", voice, "-s", String(wpm)], output: "-w" });

// The slowest supported setting that fits is chosen; nothing changes without an overrun.
assert.equal(fasterProfile(say(100), 1800, 1800), undefined);
assert.equal(fasterProfile(say(100), 1700, 1800), undefined);
assert.deepEqual(fasterProfile(say(100), 1900, 1800)?.settings, say(140).settings);
assert.deepEqual(fasterProfile(say(100), 2100, 1800)?.settings, say(165).settings);
// Beyond the supported range, use the fastest existing setting rather than trimming words.
assert.deepEqual(fasterProfile(say(100), 3000, 1800)?.settings, say(190).settings);
assert.equal(fasterProfile(say(190), 2000, 1800), undefined);
assert.deepEqual(fasterProfile(say(100, "Paulina"), 1900, 1800)?.settings, say(140, "Paulina").settings);
// Unknown or untimed settings are left alone.
assert.equal(fasterProfile(say(65), 2000, 1800), undefined);
assert.deepEqual(fasterProfile(espeak(141), 1950, 1800)?.settings, espeak(153).settings);
assert.deepEqual(fasterProfile(espeak(170), 2400, 1800)?.settings, espeak(185).settings);
assert.equal(fasterProfile(espeak(185), 2400, 1800), undefined);
assert.equal(fasterProfile(espeak(150, "es"), 1950, 1800)?.settings[1], "es");
checks += 12;

// An ordinal "second" is not a time unit; actual durations keep the clock.
const clock = "M0 -31V3L22 15";
const drawn = (visual: string) => diagram({ heading: "Compare", narration: "Look at the order.", visual }).join("");
assert(!drawn("flow|Possible loss first|Net gain second").includes(clock));
assert(!drawn("flow|First attempt|A second chance").includes(clock));
assert(drawn("flow|Wait thirty seconds|Check again").includes(clock));
assert(drawn("flow|Pause one second|Then answer").includes(clock));
checks += 4;

async function measured() {
  if (process.platform !== "darwin" || process.env.VIDLASH_ESPEAK_PATH) return false;
  try { execFileSync("/usr/bin/say", ["-v", "?"], { stdio: "ignore" }); } catch { return false; }
  const dir = await mkdtemp(path.join(tmpdir(), "vidlash-speech-"));
  try {
    // Long words and clauses make the pre-recording estimate too optimistic.
    const narration = [
      "Philosophical traditions distinguish involuntary preliminary reactions from considered judgments about what matters.",
      "Practitioners examine interpretations deliberately, acknowledging feelings, responsibilities, relationships and circumstances beyond individual control.",
      "Contemporary applications emphasize practical wisdom, fairness, courage and moderation within ordinary obligations.",
      "Imagine someone reconsidering a disappointing retirement plan, acknowledging frustration, then choosing constructive conversations.",
      "Acknowledging uncertainty, they evaluate alternatives carefully, consulting trusted companions rather than pretending everything is acceptable.",
    ];
    const lesson: Lesson = { title: "Timing", mode: "generated", sources: [],
      scenes: narration.map((text, i) => ({ heading: "Scene " + (i + 1), narration: text, visual: "" })) };
    const target = 20;
    const voices = await recordVoices(lesson, dir, target);
    assert.equal(voices.length, narration.length);
    const seconds = voices.reduce((sum, voice) => sum + voice.frames, 0) / FPS;
    // Identify the setting actually used from the recording cache key.
    const key = (rate: number, text: string) => createHash("sha256")
      .update(JSON.stringify(["/usr/bin/say", say(rate).settings, text])).digest("hex") + ".wav";
    const rates = [15, 45, 50, 100, 140, 165, 185, 190].filter(rate => key(rate, narration[0]) === voices[0].cacheKey);
    assert.equal(rates.length, 1, "one recorded setting");
    // A measured overrun is fitted unless the fastest existing setting is already in use.
    assert(seconds <= target + 1.2 || rates[0] === 190, `fitted ${seconds}s at ${rates[0]}`);
    console.log(`  measured: ${seconds.toFixed(2)}s for a ${target}s target at setting ${rates[0]}`);
    return true;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

measured().then(ran => {
  console.log(`PASS ${checks} speech-fitting and timing-icon checks${ran ? " plus a measured system-voice recording" : ""}`);
}).catch(error => { console.error(error); process.exitCode = 1; });
