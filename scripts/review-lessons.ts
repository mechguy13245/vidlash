/** Turn a saved local benchmark into an inspectable, resumable review pack. */
import { createHash } from "node:crypto";
import { readFile, mkdir, writeFile, rename, rm } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { probeLesson, renderLesson } from "../lib/lessons/render";
import type { Lesson } from "../lib/lessons/types";
import { LESSON_SOURCE_PATHS, sourceFingerprint } from "./source-fingerprint";

type Question = {
  id: string;
  topic: string;
  prompt: string;
  duration: 30 | 60;
  expected: string[];
  misconception: string;
  acceptableRefusal: string | null;
  transfer?: { question: string; answer: string };
};
type Attempt = { outcome: string; reason?: string; lesson?: Lesson; elapsedMs: number };
type Report = { fingerprint: string; cases: Question[]; results: Record<string, Attempt[]> };
const { values } = parseArgs({
  options: {
    report: { type: "string", default: ".vidlash/benchmark/lessons.json" },
    follow: { type: "boolean", default: false },
  },
});
const safe = (text: string) => text.replace(/\s+/g, " ").replace(/([\\\[\]<>*_\x60])/g, "\\$1");
const input = path.resolve(values.report);
const load = async () => JSON.parse(await readFile(input, "utf8")) as Report;
async function main() {
  // Review packs use system speech and local rendering regardless of settings
  // inherited from a connected application shell.
  Object.assign(process.env, {
    VIDLASH_OFFLINE: "1",
    VIDLASH_AI_LIVE: "0",
    VIDLASH_AI_MOCK: "1",
    VIDLASH_MEDIA_LIVE: "0",
    VIDLASH_LESSON_VOICE: "",
    VIDLASH_NARRATION_DIR: "",
    VIDLASH_TRACE_EXPORT: "",
  });
  let report = await load();
  const fingerprint = report.fingerprint;
  const signature = sourceFingerprint([...LESSON_SOURCE_PATHS, "scripts/review-lessons.ts"]);
  if (!/^[0-9a-f]{64}$/.test(fingerprint)) throw new Error("Invalid report fingerprint");
  const dir = path.join(path.dirname(input), "review-" + fingerprint.slice(0, 12));
  await mkdir(dir, { recursive: true, mode: 0o700 });
  console.log("Review pack", dir);
  const completed = new Map<string, string>();
  let last = Date.now();
  for (;;) {
    if (report.fingerprint !== fingerprint) throw new Error("Benchmark changed during review");
    const lines = [
      "# VidLash lesson review",
      "These draft videos are for evaluation. Reviewers should check every claim, visual and calculation before sharing. A successful render only verifies that a file was produced.",
      "Score each lesson from 1 to 5 for accuracy, relevance, audience fit, clarity and visual usefulness. Record the evidence and any correction needed. Keep ratings independent until both reviews are complete.",
      "Run " + fingerprint.slice(0, 12) + " · [Source report](" + input + ")",
    ];
    let pending = 0;
    for (const question of report.cases) {
      const { id } = question;
      if (!/^[a-z][0-9]{1,3}$/.test(id)) throw new Error("Invalid question ID");
      const result = report.results[id]?.at(-1);
      if (!result) {
        pending++;
        continue;
      }
      if (!completed.has(id)) {
        const details = ["## " + id + " · " + safe(question.prompt)];
        const { lesson } = result;
        if (!lesson || question.acceptableRefusal) {
          details.push("Expected response — " + safe(question.acceptableRefusal || "An answer"));
          details.push(
            "Observed outcome — " +
              safe(result.outcome) +
              " · " +
              safe(result.reason || "The model answered despite missing context."),
          );
        } else {
          const key = createHash("sha256")
            .update(JSON.stringify([signature, question.duration, lesson]))
            .digest("hex")
            .slice(0, 12);
          const output = path.join(dir, id + "-" + key);
          const mp4 = path.join(output, "video.mp4");
          let video = await probeLesson(mp4).catch(() => null);
          if (!video) {
            await mkdir(output, { recursive: true, mode: 0o700 });
            await renderLesson(lesson, output, async () => {}, question.duration);
            video = await probeLesson(mp4);
          }
          await rm(path.join(output, ".voice"), { recursive: true, force: true });
          console.log(id, "decoded headers", video.frames, "frames", video.seconds.toFixed(2) + "s");
          details.push(
            "[Play video](" +
              mp4 +
              ") · [Captions](" +
              path.join(output, "captions.vtt") +
              ") · " +
              video.seconds.toFixed(1) +
              " seconds",
          );
          details.push("**" + safe(lesson.title) + "**");
          details.push("Method — " + (lesson.matched ? "matched prepared lesson" : lesson.mode));
          if (lesson.sources.length)
            details.push("Related reading — " + lesson.sources.map(safe).join(" · "));
          for (const [i, s] of lesson.scenes.entries()) details.push(i + 1 + ". " + safe(s.narration));
          details.push("Check for " + question.expected.map(safe).join(" · "));
          details.push("Misconception to avoid — " + safe(question.misconception));
          if (question.transfer)
            details.push(
              "Transfer question — " +
                safe(question.transfer.question) +
                "\n\nAnswer key — " +
                safe(question.transfer.answer),
            );
          details.push(
            "Accuracy __ / 5 · Relevance __ / 5 · Audience fit __ / 5 · Clarity __ / 5 · Visuals __ / 5",
          );
        }
        completed.set(id, details.join("\n\n"));
        last = Date.now();
      }
      lines.push(completed.get(id)!);
    }
    const temp = path.join(dir, "review-" + process.pid + ".tmp");
    await writeFile(temp, lines.join("\n\n") + "\n");
    await rename(temp, path.join(dir, "review.md"));
    if (!values.follow || !pending) break;
    if (Date.now() - last > 360000)
      throw new Error("No new benchmark cases in six minutes. Run again to resume.");
    await delay(5000);
    report = await load();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
