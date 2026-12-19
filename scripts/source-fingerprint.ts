import { createHash } from "node:crypto";
import { lstatSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

// Include the whole lesson tree so new references, guards, motion and caption
// modules invalidate saved results without maintaining another filename list.
export const LESSON_SOURCE_PATHS = [
  "lib/lessons",
  "lib/media/tts.ts",
  "lib/canvas/presets.ts",
  "lib/canvas/types.ts",
  "scripts/lesson-model.py",
  "scripts/source-fingerprint.ts",
  "package-lock.json",
] as const;

export function sourceFingerprint(inputs: readonly string[], root = process.cwd()) {
  const files = new Set<string>();
  function visit(relative: string) {
    const absolute = path.resolve(root, relative);
    const entry = lstatSync(absolute);
    if (entry.isSymbolicLink()) throw new Error("Source fingerprint cannot follow a symbolic link: " + relative);
    if (entry.isDirectory()) {
      for (const name of readdirSync(absolute).sort()) visit(path.join(relative, name));
    } else if (entry.isFile()) {
      files.add(relative.split(path.sep).join("/"));
    }
  }
  for (const input of inputs) visit(input);
  const hash = createHash("sha256");
  for (const file of [...files].sort()) {
    const content = readFileSync(path.resolve(root, file));
    hash.update(JSON.stringify([file, content.length])).update("\n").update(content);
  }
  return hash.digest("hex");
}
