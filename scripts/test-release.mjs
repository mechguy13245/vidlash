// Start the built app with an empty private library and an unused loopback port.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const listener = createServer();
listener.listen(0, "127.0.0.1");
await once(listener, "listening");
const port = listener.address().port;
listener.close();
await once(listener, "close");
const dir = await mkdtemp(join(tmpdir(), "vidlash-release-"));
const env = { ...process.env, PORT: String(port), VIDLASH_DATA_DIR: dir, VIDLASH_LESSON_MODEL: "off", VIDLASH_TEST_BILLING: "1" };
const server = spawn(process.execPath, ["scripts/local.mjs", "start"], { env, stdio: "inherit" });
const closed = once(server, "exit");
try {
  let ready = false;
  for (let tries = 0; tries < 100 && server.exitCode === null; tries++) {
    try {
      const status = await fetch("http://127.0.0.1:" + port + "/api/health", {
        signal: AbortSignal.timeout(1500),
      });
      if (status.ok && (await status.json()).jobs === "local") {
        ready = true;
        break;
      }
    } catch {}
    await delay(150);
  }
  if (!ready) throw new Error("Start a successful offline production build before exercising the release.");
  const checks = process.argv.includes("--browser")
    ? [["scripts/test-studio-session.mjs"], ...["test-checkout-ui", "test-workspace-account", "test-journey"].map(name =>
      ["scripts/quality/" + name + ".mjs", "http://127.0.0.1:" + port])]
    : [["scripts/test-http.mjs"]];
  for (const args of checks) {
    const child = spawn(process.execPath, args, { env, stdio: "inherit" });
    const [exit] = await once(child, "exit");
    if (exit !== 0) {
      process.exitCode = exit ?? 1;
      break;
    }
  }
} finally {
  server.kill("SIGTERM");
  await closed;
  await rm(dir, { recursive: true, force: true });
}
