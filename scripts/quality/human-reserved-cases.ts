/**
 * Loads a separately frozen reserved case file. The original frozen set in
 * human-topics-cases.ts stays byte-for-byte unchanged so earlier receipts keep
 * their fingerprints. A reserved file is written before its first run, kept
 * private until that run is reviewed, and retired once used for tuning.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { z } from "zod";
import type { HumanCase } from "./human-topics-cases";

const text = z.string().trim().min(1).max(600);
const caseSchema = z.object({
  id: z.string().regex(/^(?:love|detachment|stoicism|cynicism|money|risk)-r[2-9]-[12]$/),
  topic: z.enum(["love", "detachment", "stoicism", "cynicism", "money", "risk"]),
  split: z.string().regex(/^reserved-[2-9]$/),
  kind: z.enum(["definition", "situation", "false-premise", "missing-material"]),
  prompt: text,
  duration: z.union([z.literal(30), z.literal(60)]),
  required: z.array(text).min(1).max(4),
  severeFailures: z.array(text).min(1).max(4),
}).strict();
const fileSchema = z.array(caseSchema).length(12);

export type ReservedCase = Omit<HumanCase, "split"> & { split: `reserved-${number}` };

export function loadReservedCases(file: string) {
  const raw = readFileSync(file);
  // Fingerprint the file's own key order; validation must not rewrite a case.
  const data: unknown = JSON.parse(raw.toString("utf8"));
  fileSchema.parse(data);
  const cases = data as ReservedCase[];
  const ids = new Set(cases.map(row => row.id));
  if (ids.size !== cases.length || cases.some(row => !row.id.startsWith(row.topic + "-")) ||
      new Set(cases.map(row => row.split)).size !== 1 || cases.some(row => !row.id.includes("-r" + row.split.slice(9) + "-")))
    throw new Error("Reserved case IDs must be unique, match their topics and share one reserved split.");
  for (const topic of ["love", "detachment", "stoicism", "cynicism", "money", "risk"])
    if (cases.filter(row => row.topic === topic).length !== 2) throw new Error("Use two reserved cases per topic.");
  return {
    cases,
    fileSha256: createHash("sha256").update(raw).digest("hex"),
    casesFingerprint: createHash("sha256").update(JSON.stringify(cases)).digest("hex"),
  };
}
