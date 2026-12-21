// Print counts and timing only. Never select owners, titles, prompts or transcripts.
import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { FEEDBACK } from "../lib/lessons/types.ts";

const file = resolve(process.env.VIDLASH_DATA_DIR || ".vidlash", "lessons.db");
if (!existsSync(file)) {
  console.log("No local library yet.");
  process.exit(0);
}
const db = new DatabaseSync(file, { readOnly: true });
const rows = db
  .prepare(
    `SELECT state, attempts, heartbeat-created AS elapsed,
  json_extract(job,'$.feedback') AS feedback,
  coalesce(json_extract(job,'$.lesson.mode'),'unwritten') AS mode
  FROM lessons WHERE created>? ORDER BY elapsed`,
  )
  .all(Date.now() - 7 * 86400000);
db.close();
function summarize(group) {
  const inState = (state) => group.filter((r) => r.state === state).length;
  const successful = group.filter((r) => r.state === "done");
  const p = (q) =>
    successful.length
      ? Math.round(successful[Math.ceil(q * successful.length) - 1].elapsed / 100) / 10
      : null;
  return {
    total: group.length,
    ready: successful.length,
    feedback: Object.fromEntries(
      FEEDBACK.map((value) => [
        value,
        successful.filter((row) => row.feedback === value).length,
      ]),
    ),
    unrated: successful.filter((row) => !row.feedback).length,
    failed: inState("failed"),
    queued: inState("queued"),
    running: inState("running"),
    recoveredAttempts: group.filter((r) => r.attempts > 1).length,
    medianSecondsToReady: p(0.5),
    p95SecondsToReady: p(0.95),
  };
}
const groups = Object.fromEntries(
  Array.from(new Set(rows.map((row) => row.mode)), (mode) => [
    mode,
    summarize(rows.filter((row) => row.mode === mode)),
  ]),
);
console.log(JSON.stringify({ retainedLastSevenDays: summarize(rows), groups }, null, 2));
