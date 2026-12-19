// Preloaded only by traced commands. Read two values, never execute a shell file.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseEnv } from "node:util";

const env = process.env;
if (!env.MASTRA_PLATFORM_ACCESS_TOKEN && !env.MASTRA_PROJECT_ID) {
  const file = join(homedir(), ".config", "vidlash", "mastra.env");
  let config;
  try {
    config = parseEnv(readFileSync(file, "utf8"));
  } catch {
    throw new Error("Set the two server-side Mastra variables or configure ~/.config/vidlash/mastra.env.");
  }
  env.MASTRA_PLATFORM_ACCESS_TOKEN = config.MASTRA_PLATFORM_ACCESS_TOKEN || "";
  env.MASTRA_PROJECT_ID = config.MASTRA_PROJECT_ID || "";
}
if (
  !env.MASTRA_PLATFORM_ACCESS_TOKEN ||
  env.MASTRA_PLATFORM_ACCESS_TOKEN.startsWith("msk-gateway-") ||
  !/^[0-9a-f-]{36}$/i.test(env.MASTRA_PROJECT_ID || "")
) {
  throw new Error("Use a Mastra Platform access token and project ID for tracing.");
}
env.VIDLASH_TRACE_EXPORT = "mastra";
