/**
 * Build locally first. Cloud resources require explicit --create.
 * Reuse a prior prepared runtime with --create --from-snapshot <snapshotId>.
 * Every retry uploads the current worker and reruns all media checks.
 */
import { createHash } from "node:crypto";
import { appendFile, readFile, writeFile } from "node:fs/promises";
import type { Command } from "@vercel/sandbox";
import { LESSON_ESPEAK_PATH, LESSON_WORKER_DIRECTORY } from "../lib/lessons/sandbox-protocol";

async function main() {
  const args = process.argv.slice(2);
  if (args[0] !== "--create" || (args.length !== 1 &&
    !(args.length === 3 && args[1] === "--from-snapshot" && /^[a-zA-Z0-9_-]{1,200}$/.test(args[2])))) {
    throw new Error("Run the local worker bundle command, then explicitly pass --create to prepare a cloud snapshot.");
  }
  const sourceSnapshot = args.length === 3 ? args[2] : undefined;
  const worker = await readFile("build/lesson-sandbox/runner.mjs");
  const manifest = JSON.parse(await readFile("build/lesson-sandbox/manifest.json", "utf8")) as {
    version: number; sha256: string; dependencies: Record<string, string>;
  };
  if (manifest.version !== 1 || createHash("sha256").update(worker).digest("hex") !== manifest.sha256)
    throw new Error("The worker bundle does not match its build manifest.");
  const dependencies = ["sharp", "@remotion/renderer", "@vercel/blob"].map(name => {
    const version = manifest.dependencies[name];
    if (!/^\d+\.\d+\.\d+$/.test(version ?? "")) throw new Error("Unpinned worker dependency.");
    return `${name}@${version}`;
  });
  const speech = await readFile("scripts/install-lesson-speech.sh");
  const logPath = "build/lesson-sandbox/prepare.log";
  await writeFile(logPath, "Lesson Sandbox preparation\n", { mode: 0o600 });
  async function finish(command: Command, phase: string) {
    const result = await command.wait();
    // These setup commands receive no provider or Blob credentials. Keep their
    // bounded diagnostics in an ignored, private local log, never in chat output.
    const output = (await command.output("both").catch(() => "Command output unavailable.")).slice(-512 * 1024);
    await appendFile(logPath, `\n${phase} (exit ${result.exitCode})\n${output}\n`, { mode: 0o600 });
    if (result.exitCode !== 0) throw new Error(phase + " failed. See build/lesson-sandbox/prepare.log.");
  }
  console.log("Preparing the lesson renderer runtime.");
  // @remotion/vercel is ESM-only; tsx loads this repository's .ts scripts as CJS.
  const { createSandbox } = await import("@remotion/vercel");
  const { Sandbox } = await import("@vercel/sandbox");
  const sandbox = sourceSnapshot
    ? await Sandbox.create({ source: { type: "snapshot", snapshotId: sourceSnapshot }, resources: { vcpus: 4 }, timeout: 25 * 60_000 })
    : await createSandbox({
      resources: { vcpus: 4 }, timeoutInMilliseconds: 25 * 60_000,
      onProgress: async ({ message }) => { await appendFile(logPath, message + "\n", { mode: 0o600 }); },
    });
  try {
    if (sourceSnapshot) {
      const prior = await sandbox.readFileToBuffer({ path: LESSON_WORKER_DIRECTORY + "/manifest.json" });
      const installedSpeech = await sandbox.readFileToBuffer({ path: LESSON_WORKER_DIRECTORY + "/install-speech.sh" });
      if (!prior || prior.length > 16 * 1024 || !installedSpeech || installedSpeech.length > 16 * 1024)
        throw new Error("The snapshot is not a prepared lesson runtime.");
      const previous = JSON.parse(prior.toString("utf8"));
      if (previous.version !== 1 || Object.entries(manifest.dependencies).some(([name, version]) => previous.dependencies?.[name] !== version) ||
        !installedSpeech.equals(speech))
        throw new Error("Prepared runtime dependencies changed. Create a fresh runtime.");
    } else {
      await sandbox.mkDir(LESSON_WORKER_DIRECTORY);
    }
    await sandbox.writeFiles([
      { path: LESSON_WORKER_DIRECTORY + "/runner.mjs", content: worker },
      { path: LESSON_WORKER_DIRECTORY + "/manifest.json", content: Buffer.from(JSON.stringify(manifest)) },
      { path: LESSON_WORKER_DIRECTORY + "/install-speech.sh", content: speech },
    ]);
    if (!sourceSnapshot) {
      const install = await sandbox.runCommand({ cmd: "pnpm", args: ["add", "--save-exact", ...dependencies], cwd: "/vercel/sandbox", detached: true });
      await finish(install, "Worker dependency installation");
      console.log("Installing the pinned speech engine and teaching fonts.");
      const voice = await sandbox.runCommand({ cmd: "bash", args: [LESSON_WORKER_DIRECTORY + "/install-speech.sh"], detached: true });
      await finish(voice, "Speech engine installation");
    }
    console.log("Checking speech, complete video playback and exact revision audio.");
    const check = await sandbox.runCommand({
      cmd: "node", args: ["--conditions=react-server", LESSON_WORKER_DIRECTORY + "/runner.mjs", "--check-runtime"],
      cwd: LESSON_WORKER_DIRECTORY, detached: true,
      env: { NODE_ENV: "production", VIDLASH_OFFLINE: "1", VIDLASH_AI_LIVE: "0", VIDLASH_MEDIA_LIVE: "0", VIDLASH_ESPEAK_PATH: LESSON_ESPEAK_PATH },
    });
    try {
      await finish(check, "Lesson runtime verification");
    } catch (error) {
      // Preserve only this credential-free prepared runtime, never an account job.
      // A failing worker is not promoted as a production snapshot.
      try {
        const prepared = await sandbox.snapshot({ expiration: 24 * 60 * 60_000 });
        await writeFile("build/lesson-sandbox/prepared-runtime.json", JSON.stringify({
          snapshotId: prepared.snapshotId, productionReady: false, workerSha256: manifest.sha256,
        }, null, 2) + "\n", { mode: 0o600 });
        await appendFile(logPath, `\nPrepared runtime snapshot for retry: ${prepared.snapshotId}\n`, { mode: 0o600 });
        console.log("Saved the prepared runtime for retry in build/lesson-sandbox/prepared-runtime.json.");
      } catch {
        await appendFile(logPath, "\nCould not preserve the prepared runtime for retry.\n", { mode: 0o600 });
      }
      throw error;
    }
    const snapshot = await sandbox.snapshot({ expiration: 0 });
    console.log(JSON.stringify({ snapshotId: snapshot.snapshotId, workerSha256: manifest.sha256 }));
  } finally {
    await sandbox.stop().catch(() => {});
  }
}

main().catch(error => {
  const known = new Set([
    "Run the local worker bundle command, then explicitly pass --create to prepare a cloud snapshot.",
    "The worker bundle does not match its build manifest.", "Unpinned worker dependency.",
    "The snapshot is not a prepared lesson runtime.", "Prepared runtime dependencies changed. Create a fresh runtime.",
    ...["Worker dependency installation", "Speech engine installation", "Lesson runtime verification"]
      .map(phase => phase + " failed. See build/lesson-sandbox/prepare.log."),
  ]);
  console.error(error instanceof Error && known.has(error.message) ? error.message : "Could not prepare the lesson renderer.");
  process.exitCode = 1;
});
