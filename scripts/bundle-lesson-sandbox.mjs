import { build } from "esbuild";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const directory = path.resolve("build/lesson-sandbox");
await mkdir(directory, { recursive: true });
const file = path.join(directory, "runner.mjs");
const packages = ["sharp", "@remotion/renderer", "@vercel/blob"];
const dependencies = Object.fromEntries(await Promise.all(packages.map(async name => [
  name, JSON.parse(await readFile(path.join("node_modules", name, "package.json"), "utf8")).version,
])));
const result = await build({
  entryPoints: ["scripts/lesson-sandbox-runner.ts"], outfile: file,
  platform: "node", target: "node24", format: "esm", bundle: true,
  external: packages, sourcemap: false, metafile: true, legalComments: "none",
  banner: { js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);" },
  plugins: [{
    name: "server-cli",
    setup(builder) {
      builder.onResolve({ filter: /^server-only$/ }, () => ({ path: "server-only", namespace: "server-cli" }));
      builder.onLoad({ filter: /.*/, namespace: "server-cli" }, () => ({ contents: "export {};", loader: "js" }));
    },
  }],
});
if (Object.keys(result.metafile.inputs).some(name => /(?:^|\/)(?:\.vidlash|\.cache|\.env(?:\.|$))/.test(name)))
  throw new Error("Private files entered the worker bundle.");
const sha256 = createHash("sha256").update(await readFile(file)).digest("hex");
await writeFile(path.join(directory, "manifest.json"), JSON.stringify({ version: 1, sha256, dependencies }, null, 2) + "\n");
console.log("Built lesson worker", sha256);
