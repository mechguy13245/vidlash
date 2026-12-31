import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import assert from "node:assert/strict";

const tmp = mkdtempSync(join(tmpdir(), "ing-alert-test-"));
process.argv[2] = join(tmp, "env");
process.argv[3] = join(tmp, "state");
writeFileSync(process.argv[2], "INNGEST_SIGNING_KEY=fixture");
const start = Date.now() - 60_000;
const messages = [];
let used = 0;
globalThis.fetch = async () => Response.json({ data: {
  periodStart: new Date(start), periodEnd: new Date(start + 3_600_000), executions: used, executionsLimit: 50000,
} });
childProcess.execFileSync = (file, args) => {
  assert.equal(file, "/usr/bin/osascript");
  messages.push(args[1]);
};
syncBuiltinESMExports();
try {
  const readings = [[1000,0],[25000,1],[29000,1],[35000,2],[42500,3],[47500,4],[50004,5],[50004,5],[0,6]];
  for (const [index, [value, count]] of readings.entries()) {
    used = value;
    await import("./monitor-inngest.mjs?fixture=" + index);
    assert.equal(messages.length, count);
  }
  assert(!readFileSync(process.argv[3], "utf8").includes("fixture"));
  console.log("PASS Inngest notification thresholds, reserve, deduplication and recovery");
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
