import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

export type QualityCase = {
  id: string;
  group: string;
  prompt: string;
  duration: 30 | 60;
  expected: "lesson" | "clarification" | "comparison";
};

export function qualityCases() {
  const rows: QualityCase[] = [];
  let group = "";
  for (const line of readFileSync(new URL("./questions.txt", import.meta.url), "utf8").split(/\r?\n/)) {
    if (line.startsWith("# ")) group = line.slice(2);
    else if (line.trim()) {
      assert(group);
      const n = rows.length + 1;
      rows.push({
        id: "case-" + String(n).padStart(3, "0"),
        group,
        prompt: line.trim(),
        duration: n % 4 === 0 ? 60 : 30,
        expected:
          group === "Clarification"
            ? "clarification"
            : group === "Fraction comparisons"
              ? "comparison"
              : "lesson",
      });
    }
  }
  assert.equal(rows.length, 300);
  assert.equal(new Set(rows.map((r) => r.prompt.toLowerCase())).size, rows.length);
  return rows;
}
