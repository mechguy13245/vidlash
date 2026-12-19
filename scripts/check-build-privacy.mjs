// A deployable build must never carry a developer's private video library.
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const base = path.resolve(".next");
const roots = new Set([path.resolve(".vidlash")]);
if (process.env.VIDLASH_DATA_DIR) roots.add(path.resolve(process.env.VIDLASH_DATA_DIR));
if (process.env.VIDLASH_NARRATION_DIR) roots.add(path.resolve(process.env.VIDLASH_NARRATION_DIR));
let manifests = 0,
  unsafe = 0;
for (const relative of await readdir(base, { recursive: true })) {
  if (relative.startsWith("dev" + path.sep) || !relative.endsWith(".nft.json")) continue;
  const file = path.join(base, relative);
  const manifest = JSON.parse(await readFile(file, "utf8"));
  manifests++;
  for (const traced of manifest.files) {
    const full = path.resolve(path.dirname(file), traced);
    const name = path.basename(full);
    if (
      [...roots].some((root) => full === root || full.startsWith(root + path.sep)) ||
      (/^(?:lessons\.db(?:-wal|-shm)?|\.env(?:\..+)?)$/.test(name) && !name.endsWith(".example")) ||
      full.split(path.sep).includes(".voice")
    )
      unsafe++;
  }
}
if (!manifests) throw new Error("The optimized build has no file traces to inspect.");
if (unsafe)
  throw new Error(
    "Private runtime files were found in deployment traces (" +
      unsafe +
      " entries). Do not deploy this build.",
  );
console.log("PASS", manifests, "production file traces exclude private runtime files.");
