/** Synthetic research only: no accounts, credits, jobs, renders or deployment. */
import { execFileSync } from "node:child_process";
import { randomUUID, createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { parseArgs, parseEnv } from "node:util";
import { canGenerate, LessonError, localModel, writeLesson } from "../../lib/lessons/author";
import { editorialIssue, storyboardFeedback } from "../../lib/lessons/editor";
import { modelFor } from "../../lib/ai/models";
import { LESSON_SOURCE_PATHS, sourceFingerprint } from "../source-fingerprint";
import { humanCases } from "./human-topics-cases";
import { withWriterDiagnostics, type WriterDiagnostic } from "../../lib/lessons/writer-diagnostics";

async function main() {
  const { values } = parseArgs({ options: {
    run: { type: "string" }, writer: { type: "string", default: "off" },
    env: { type: "string" }, only: { type: "string" },
    split: { type: "string", default: "baseline" }, concurrency: { type: "string", default: "1" },
  } });
  if (!values.run || !/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(values.run)) throw Error("Use a new --run NAME.");
  if (!["off", "local", "hosted"].includes(values.writer)) throw Error("Choose --writer off, local or hosted.");
  if (!["baseline", "holdout"].includes(values.split)) throw Error("Choose a valid split.");
  const concurrency = Number(values.concurrency);
  if (![1, 2].includes(concurrency) || (values.writer !== "hosted" && concurrency !== 1))
    throw Error("Use one worker, or at most two hosted workers.");
  const selected = values.only ? new Set(values.only.split(",")) : undefined;
  const rows = humanCases.filter(row => row.split === values.split && (!selected || selected.has(row.id)));
  if (!rows.length || (selected && rows.length !== selected.size)) throw Error("Unknown or wrong-split case.");

  // Load only inference settings, never database, account or storage credentials.
  process.env.VIDLASH_AI_LIVE = "0";
  process.env.VIDLASH_AI_MOCK = "1";
  process.env.VIDLASH_OFFLINE = "1";
  if (values.writer === "off") process.env.VIDLASH_LESSON_MODEL = "off";
  if (values.writer === "hosted") {
    if (!values.env) throw Error("Hosted inference requires an explicit --env file.");
    const config = parseEnv(await readFile(values.env, "utf8"));
    const key = config.ANTHROPIC_API_KEY?.trim();
    if (!key || key === "[SENSITIVE]") throw Error("Hosted key unavailable in the selected file.");
    for (const key of Object.keys(process.env)) if (/^VIDLASH_MODEL_/.test(key)) delete process.env[key];
    for (const [key, value] of Object.entries(config))
      if (/^VIDLASH_MODEL_/.test(key) && value && value !== "[SENSITIVE]") process.env[key] = value;
    process.env.ANTHROPIC_API_KEY = key;
    process.env.VIDLASH_AI_LIVE = "1";
    process.env.VIDLASH_AI_MOCK = "0";
    process.env.VIDLASH_OFFLINE = "0";
    delete process.env.VIDLASH_LESSON_MODEL;
  }
  if (values.writer !== "off" && !canGenerate()) throw Error("The selected writer is unavailable.");
  const root = ".vidlash/quality";
  const dir = join(root, values.run);
  await mkdir(root, { recursive: true, mode: 0o700 });
  await mkdir(dir, { mode: 0o700 }); // A run never overwrites earlier evidence.
  const save = (file: string, value: unknown) => writeFile(join(dir, file), JSON.stringify(value, null, 2) + "\n", { flag: "wx", mode: 0o600 });
  const manifest = {
    schema: 1, startedAt: new Date().toISOString(), writer: values.writer,
    writerModel: values.writer === "hosted" ? modelFor("writer") : values.writer === "local" ? basename(localModel()!) : null,
    judgeModel: values.writer === "hosted" ? modelFor("judge") : null,
    sourceCommit: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
    sourceFingerprint: sourceFingerprint(LESSON_SOURCE_PATHS),
    casesFingerprint: createHash("sha256").update(JSON.stringify(humanCases)).digest("hex"),
    split: values.split, caseIds: rows.map(row => row.id), concurrency,
    grading: "Structural observations only. Semantic scores require a separate review; no audience outcomes measured.",
  };
  await save("manifest.json", manifest);
  let next = 0;
  const summaries: unknown[] = [];
  async function worker() {
    while (next < rows.length) {
      const row = rows[next++];
      const started = Date.now();
      const diagnostics: WriterDiagnostic[] = [];
      let record;
      try {
        // Rubric, expected criteria and severe-failure examples remain held out.
        const lesson = await withWriterDiagnostics(diagnostics, () => writeLesson({ id: randomUUID(), prompt: row.prompt, duration: row.duration }));
        const text = lesson.scenes.map(scene => scene.narration).join(" ");
        const observation = {
          words: text.trim().split(/\s+/).length, scenes: lesson.scenes.length,
          blankVisuals: lesson.scenes.filter(scene => !scene.visual).length,
          sources: lesson.sources.length,
          editorialFlag: !!editorialIssue(text),
          storyboardFlag: !!storyboardFeedback(row.prompt, lesson),
        };
        record = { id: row.id, prompt: row.prompt, duration: row.duration, lesson, observation, diagnostics, ms: Date.now() - started };
        summaries.push({ id: row.id, result: lesson.mode, ...observation, ms: record.ms });
      } catch (error) {
        record = { id: row.id, prompt: row.prompt, duration: row.duration,
          error: error instanceof LessonError ? error.message : "Writer failed", diagnostics, ms: Date.now() - started };
        summaries.push({ id: row.id, result: "no-lesson", ms: record.ms });
      }
      await save(row.id + ".json", record);
      console.log(JSON.stringify({ id: row.id, outcome: "lesson" in record ? "draft" : "no-lesson", ms: record.ms }));
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  await save("observations.json", { finishedAt: new Date().toISOString(), observations: summaries });
}

main().catch(error => {
  console.error(error instanceof Error && !/key|token|credential/i.test(error.message) ? error.message : "Evaluation could not start.");
  process.exitCode = 1;
});
