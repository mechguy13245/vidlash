/** Record synthetic drafts only. Never import user jobs or cloud credentials. */
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { canGenerate, LessonError, writeLesson } from "../../lib/lessons/author";
import { qualityCases } from "./cases";

async function main() {
  const { values } = parseArgs({
    options: {
      run: { type: "string" },
      only: { type: "string" },
      writer: { type: "boolean", default: false },
    },
  });
  if (!values.run || !/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(values.run))
    throw Error("Choose a new run name with --run NAME.");
  if (!values.writer) process.env.VIDLASH_LESSON_MODEL = "off";
  if (values.writer && !canGenerate()) throw Error("Set up a local writer first.");
  const selected = values.only === undefined ? undefined : new Set(values.only.split(","));
  const rows = qualityCases().filter((row) => !selected || selected.has(row.id));
  if (!rows.length || (selected && selected.size !== rows.length)) throw Error("Unknown case in --only.");
  const root = ".vidlash/quality";
  const dir = join(root, values.run);
  await mkdir(root, { mode: 0o700, recursive: true });
  await mkdir(dir, { mode: 0o700 }); // Never mix outputs from different writer revisions.
  for (const { id, prompt, duration } of rows) {
    const request = { id: randomUUID(), prompt, duration };
    const start = Date.now();
    let result;
    try {
      result = { lesson: await writeLesson(request) };
    } catch (error) {
      result = { error: error instanceof LessonError ? error.message : "Writer failed" };
    }
    await writeFile(
      join(dir, id + ".json"),
      JSON.stringify({ id, prompt, duration, ...result, ms: Date.now() - start }),
      { flag: "wx", mode: 0o600 },
    );
    console.log(id, result.lesson?.mode ?? "no lesson");
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Could not record the drafts.");
  process.exitCode = 1;
});
