/** Read-only structural/outcome report. Never infer a semantic pass from these counts. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { lessonIssues } from "../../lib/lessons/messages";
import { humanCases, type HumanCase } from "./human-topics-cases";
import { loadReservedCases, type ReservedCase } from "./human-reserved-cases";
import { WRITER_OUTCOMES, WRITER_PROVIDERS, WRITER_STAGES } from "../../lib/lessons/writer-diagnostics";

const required = z.string().trim().min(1);
const recordSchema = z.object({
  id: required, prompt: required, duration: z.union([z.literal(30), z.literal(60)]), ms: z.number().nonnegative(),
  lesson: z.object({
    title: required, sources: z.array(z.string()),
    mode: z.enum(["sample", "generated", "notes", "calculated", "reference"]),
    scenes: z.array(z.object({ heading: required, narration: required, visual: z.string() })).min(1),
  }).optional(),
  error: required.optional(),
  diagnostics: z.array(z.object({
    stage: z.enum(WRITER_STAGES), provider: z.enum(WRITER_PROVIDERS), outcome: z.enum(WRITER_OUTCOMES),
    status: z.number().int().min(100).max(599).optional(),
    finishReason: z.enum(["end_turn", "max_tokens", "stop_sequence", "tool_use", "pause_turn", "refusal", "model_context_window_exceeded", "unknown"]).optional(),
    durationMs: z.number().nonnegative().optional(), inputTokens: z.number().nonnegative().optional(), outputTokens: z.number().nonnegative().optional(),
  }).strict()).max(48).optional(),
}).refine(row => !!row.lesson !== !!row.error);
const manifestSchema = z.object({
  schema: z.literal(1), writer: z.enum(["off", "local", "hosted"]),
  writerModel: z.unknown(), sourceCommit: required, sourceFingerprint: required,
  casesFingerprint: required, split: z.union([z.enum(["baseline", "holdout"]), z.string().regex(/^reserved-[2-9]$/)]), caseIds: z.array(required).min(1),
});
// Runs recorded before 20 December 2026 saved the earlier material wording.
const clarificationErrors: string[] = [lessonIssues.topic, lessonIssues.material, lessonIssues.conflict, lessonIssues.clarify,
  "Paste the relevant text or describe what you see in your question."];

function main() {
  const dir = process.argv[2];
  if (!dir) throw Error("Pass the saved run directory.");
  const manifest = manifestSchema.parse(JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")));
  assert.equal(new Set(manifest.caseIds).size, manifest.caseIds.length, "Duplicate manifest case");
  // A later reserved run is checked against its own frozen file (third argument).
  let caseSet: (HumanCase | ReservedCase)[] = humanCases;
  if (manifest.split.startsWith("reserved-")) {
    assert(process.argv[3], "Pass the reserved case file");
    const reserved = loadReservedCases(process.argv[3]);
    assert.equal(manifest.casesFingerprint, reserved.casesFingerprint, "Reserved case file changed");
    caseSet = reserved.cases;
  } else assert.equal(manifest.casesFingerprint, createHash("sha256").update(JSON.stringify(humanCases)).digest("hex"), "Case set changed; use its recorded revision");
  const outcomeCounts = { draft: 0, expectedClarification: 0, unexpectedClarification: 0, writingFailure: 0, editorialFailure: 0, otherFailure: 0 };
  const observations = manifest.caseIds.map(id => {
    const row = caseSet.find(candidate => candidate.id === id);
    assert(row && row.split === manifest.split, "Unknown or wrong-split case");
    const record = recordSchema.parse(JSON.parse(readFileSync(join(dir, id + ".json"), "utf8")));
    assert.equal(record.id, id); assert.equal(record.prompt, row.prompt); assert.equal(record.duration, row.duration);
    let outcome: keyof typeof outcomeCounts;
    if (record.lesson) outcome = "draft";
    else if (clarificationErrors.includes(record.error!)) outcome = row.kind === "missing-material" ? "expectedClarification" : "unexpectedClarification";
    else outcome = record.error === lessonIssues.writing ? "writingFailure"
      : record.error === lessonIssues.inconsistent || record.error === lessonIssues.review ? "editorialFailure" : "otherFailure";
    outcomeCounts[outcome]++;
    const text = record.lesson?.scenes.map(scene => scene.narration).join(" ");
    return { id, topic: row.topic, duration: row.duration, kind: row.kind, outcome,
      ...(record.diagnostics ? { diagnostics: record.diagnostics } : {}),
      ...(record.lesson ? { words: text!.split(/\s+/).length, scenes: record.lesson.scenes.length,
        blankVisuals: record.lesson.scenes.filter(scene => !scene.visual.trim()).length,
        sources: record.lesson.sources.length } : {}),
    };
  });
  console.log(JSON.stringify({ writer: manifest.writer, model: manifest.writerModel,
    sourceCommit: manifest.sourceCommit, sourceFingerprint: manifest.sourceFingerprint,
    casesFingerprint: manifest.casesFingerprint,
    split: manifest.split, expected: manifest.caseIds.length, validRecords: observations.length,
    outcomeCounts, observations,
    limitations: ["The public writing error does not identify its cause; attribute a cause only when the saved diagnostics support it. Older records without diagnostics remain unexplained.",
      "Draft existence, visual counts and source counts do not establish accuracy or suitability.",
      "No participant comprehension, emotional benefit or older-adult accessibility result is measured."],
  }, null, 2));
}
try { main(); } catch { console.error("Run is incomplete, invalid or does not match the frozen cases."); process.exitCode = 1; }
