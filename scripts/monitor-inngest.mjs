// Run with Node 22.23+ on macOS. The LaunchAgent holds paths only.
import { execFileSync } from "node:child_process";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { readUsage, budget } from "../lib/inngest/usage.ts";

const [envPath, statePath] = process.argv.slice(2);
if (!envPath || !statePath) throw new Error("Expected private env and state paths");
const previous = (() => {
  try { return JSON.parse(readFileSync(statePath, "utf8")); } catch { return {}; }
})();
const checkedAt = new Date().toISOString();
let next, message;
try {
  const { INNGEST_SIGNING_KEY } = parseEnv(readFileSync(envPath, "utf8"));
  const usage = await readUsage(INNGEST_SIGNING_KEY);
  const { level, blocked, reserve } = budget(usage);
  const newMonth = previous.start !== usage.start;
  const crossed = level > (newMonth ? 0 : previous.level ?? 0);
  if (crossed || (blocked && (newMonth || !previous.blocked))) {
    message = usage.used.toLocaleString("en-US") + " of " + usage.limit.toLocaleString("en-US") +
      " executions used. " + (blocked ? "VidLash is reserving capacity for existing work." : "Check usage in Inngest.");
  } else if (previous.blocked && !blocked) {
    message = "The shared execution budget has room for new work again.";
  }
  next = { ...usage, level, reserve, blocked, checkedAt, failures: 0 };
} catch {
  const failures = (previous.failures ?? 0) + 1;
  if (failures === 2) message = "Two usage checks failed. Check the connection and the configured signing key.";
  next = { ...previous, checkedAt, failures };
}
if (message) {
  execFileSync("/usr/bin/osascript", ["-e", 'display notification ' + JSON.stringify(message) +
    ' with title "Helion · Inngest usage"'], { timeout: 10000, stdio: "ignore" });
  next.notifiedAt = checkedAt;
}
writeFileSync(statePath + ".tmp", JSON.stringify(next) + "\n", { mode: 0o600 });
renameSync(statePath + ".tmp", statePath);
if (next.failures) process.exitCode = 1;
