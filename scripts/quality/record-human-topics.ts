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
import { loadReservedCases } from "./human-reserved-cases";
import { withWriterDiagnostics, type WriterDiagnostic } from "../../lib/lessons/writer-diagnostics";
import { hostedWriterAvailable } from "../../lib/lessons/hosted-writer";
import { configureHumanEvaluation } from "./human-evaluation-provider";

async function main() {
  const { values } = parseArgs({ options: {
    run: { type: "string" }, writer: { type: "string", default: "off" },
    env: { type: "string" }, only: { type: "string" }, provider: { type: "string" }, cases: { type: "string" },
    split: { type: "string", default: "baseline" }, concurrency: { type: "string", default: "1" },
  } });
  if (!values.run || !/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(values.run)) throw Error("Use a new --run NAME.");
  if (!["off", "local", "hosted"].includes(values.writer)) throw Error("Choose --writer off, local or hosted.");
  if (!["baseline", "holdout"].includes(values.split) && !/^reserved-[2-9]$/.test(values.split)) throw Error("Choose a valid split.");
  // A later reserved set lives in its own frozen file; the original set is unchanged.
  if (values.split.startsWith("reserved-") !== !!values.cases) throw Error("Use --cases only with a reserved-N split.");
  const reserved = values.cases ? loadReservedCases(values.cases) : undefined;
  const caseSet = reserved ? reserved.cases : humanCases;
  const concurrency = Number(values.concurrency);
  if (![1, 2].includes(concurrency) || (values.writer !== "hosted" && concurrency !== 1))
    throw Error("Use one worker, or at most two hosted workers.");
  const selected = values.only ? new Set(values.only.split(",")) : undefined;
  const rows = caseSet.filter(row => row.split === values.split && (!selected || selected.has(row.id)));
  if (!rows.length || (selected && rows.length !== selected.size)) throw Error("Unknown or wrong-split case.");

  const config = values.env ? parseEnv(await readFile(values.env, "utf8")) : {};
  const inference = configureHumanEvaluation(values.writer as "off" | "local" | "hosted", values.provider, config);
  if (values.writer === "hosted" && !hostedWriterAvailable()) throw Error("Bedrock evaluation is unavailable.");
  if (values.writer !== "off" && !canGenerate()) throw Error("The selected writer is unavailable.");
  const root = ".vidlash/quality";
  const dir = join(root, values.run);
  await mkdir(root, { recursive: true, mode: 0o700 });
  await mkdir(dir, { mode: 0o700 }); // A run never overwrites earlier evidence.
  const save = (file: string, value: unknown) => writeFile(join(dir, file), JSON.stringify(value, null, 2) + "\n", { flag: "wx", mode: 0o600 });
  const manifest = {
    schema: 1, startedAt: new Date().toISOString(), writer: values.writer,
    writerModel: values.writer === "hosted" ? { ...modelFor("writer"), model: inference.writerModel } : values.writer === "local" ? basename(localModel()!) : null,
    judgeModel: values.writer === "hosted" ? { ...modelFor("judge"), model: inference.judgeModel } : null,
    inference,
    sourceCommit: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
    sourceFingerprint: sourceFingerprint(LESSON_SOURCE_PATHS),
    casesFingerprint: reserved ? reserved.casesFingerprint : createHash("sha256").update(JSON.stringify(humanCases)).digest("hex"),
    ...(reserved ? { casesFile: basename(values.cases!), casesFileSha256: reserved.fileSha256 } : {}),
    split: values.split, caseIds: rows.map(row => row.id), concurrency,
    grading: "Structural observations only. Semantic scores require a separate review; no audience outcomes measured.",
  };
  await save("manifest.json", manifest);
  let next = 0;
  let stopped: { afterCase: string; reason: string; status?: number } | undefined;
  const summaries: unknown[] = [];
  async function worker() {
    while (!stopped && next < rows.length) {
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
      // A permanent provider/configuration failure cannot be repaired by
      // charging through the rest of a benchmark. Preserve the incomplete run.
      const providerFailure = diagnostics.find(event => event.provider === "hosted" &&
        (event.outcome === "unavailable" || event.outcome === "http_error" && [400, 401, 403].includes(event.status ?? 0)));
      if (providerFailure) stopped = { afterCase: row.id, reason: providerFailure.outcome, status: providerFailure.status };
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  await save("observations.json", { finishedAt: new Date().toISOString(), observations: summaries });
  if (stopped) {
    await save("stopped.json", { ...stopped, completedCases: summaries.length, requestedCases: rows.length });
    throw new Error("Evaluation stopped after a provider/configuration failure; inspect the sanitized receipt.");
  }
}

main().catch(error => {
  console.error(error instanceof Error && !/key|token|credential/i.test(error.message) ? error.message : "Evaluation could not start.");
  process.exitCode = 1;
});
