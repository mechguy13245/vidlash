import { spawnSync } from "node:child_process";

// Run the installed on-device writer directly. Even a loopback HTTP adapter
// could proxy prompts to a paid service, so this command never uses one.
const env = { ...process.env };
for (const key of [
  "ANTHROPIC_API_KEY",
  "ANTHROPIC_AUTH_TOKEN",
  "ELEVENLABS_API_KEY",
  "FAL_KEY",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
  "VERCEL_OIDC_TOKEN",
  "VERCEL_TOKEN",
  "BLOB_READ_WRITE_TOKEN",
  "VIDLASH_CHAT_URL",
  "VIDLASH_CHAT_MODEL",
  "MASTRA_PLATFORM_ACCESS_TOKEN",
  "MASTRA_PROJECT_ID",
]) delete env[key];
env.VIDLASH_OFFLINE = "1";
env.VIDLASH_AI_LIVE = "";
env.VIDLASH_MEDIA_LIVE = "";
env.VIDLASH_AI_MOCK = "1";
env.VIDLASH_TRACE_EXPORT = "";
env.DATABASE_URL = "";

const result = spawnSync(
  process.execPath,
  ["--import", "tsx", "--conditions=react-server", "scripts/try-script-pipeline.ts", ...process.argv.slice(2)],
  { env, stdio: "inherit" },
);
process.exit(result.status ?? 1);
