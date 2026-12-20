// Next loads .env automatically. Explicit empty values keep configured secrets
// unavailable to the local app, including in a production-mode rehearsal.
import { spawn } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { parseEnv } from "node:util";

const operation = process.argv[2] ?? "dev";
const port = process.env.PORT || "3001";
const env = { ...process.env };
for (const file of [
  ".env.example",
  ".env",
  ".env.local",
  ...["development", "production"].flatMap((k) => [".env." + k, ".env." + k + ".local"]),
]) {
  if (existsSync(file))
    for (const key of Object.keys(parseEnv(readFileSync(file, "utf8")))) {
      if (
        !["VIDLASH_DATA_DIR", "VIDLASH_NARRATION_DIR", "VIDLASH_LESSON_MODEL", "VIDLASH_CHAT_URL", "VIDLASH_CHAT_MODEL"].includes(key)
      )
        env[key] = "";
    }
}
// A local checkout rehearsal may pass test-mode billing settings explicitly
// (for example from lib/payments/cli/fake-dodo.ts). Values in .env files are
// never used, and nothing passes through in live mode.
const billingKeys = Object.keys(process.env).filter(
  (key) => key === "PAYMENT_GATEWAYS" || key === "BILLING_DATABASE_URL" || key.startsWith("DODO_PAYMENTS_") || key.startsWith("RAZORPAY_"),
);
const testBilling = process.env.DODO_PAYMENTS_ENVIRONMENT !== "live_mode";
for (const key of billingKeys) {
  const testKey = !key.startsWith("RAZORPAY_") || process.env.RAZORPAY_KEY_ID?.startsWith("rzp_test_");
  env[key] = testBilling && testKey && operation !== "build" ? process.env[key] : "";
}
const traced = operation !== "build" && process.argv[3] === "--trace";
Object.assign(env, {
  VIDLASH_TRACE_EXPORT: traced ? "mastra" : "",
  MASTRA_PLATFORM_ACCESS_TOKEN: traced ? process.env.MASTRA_PLATFORM_ACCESS_TOKEN : "",
  MASTRA_PROJECT_ID: traced ? process.env.MASTRA_PROJECT_ID : "",
  MASTRA_GATEWAY_API_KEY: "",
  // Mastra initializes its provider registry even for observability-only use.
  // A blank base URL throws at import. Keep inference local and unreachable.
  OPENAI_BASE_URL: traced ? "http://127.0.0.1:1/disabled" : "",
  OPENAI_API_KEY: "",
  DATABASE_URL: "",
  VIDLASH_AI_LIVE: "0",
  VIDLASH_AI_MOCK: "1",
  VIDLASH_MEDIA_LIVE: "0",
  VIDLASH_NARRATION_DIR: operation === "build" ? "" : process.env.VIDLASH_NARRATION_DIR ??
    (!env.VIDLASH_DATA_DIR && existsSync(".vidlash/narration") ? ".vidlash/narration" : ""),
  VIDLASH_WORKER: operation === "build" ? "0" : "1",
  VIDLASH_OFFLINE: "1",
  VIDLASH_TEST_BILLING: process.env.VIDLASH_TEST_BILLING === "1" ? "1" : "",
  VIDLASH_PAID_PERIODS: "",
  NEXT_PUBLIC_VIDLASH_OFFLINE: "1",
  NEXT_TELEMETRY_DISABLED: "1",
  INNGEST_DEV: "1",
  INNGEST_EVENT_KEY: "",
  INNGEST_SIGNING_KEY: "",
  NEXT_PUBLIC_SITE_URL: "http://localhost:" + port,
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "offline",
});
const child = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    operation,
    ...(operation === "build" ? [] : ["--hostname", "127.0.0.1", "--port", port]),
  ],
  { env, stdio: "inherit" },
);
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.once("exit", (code, signal) => (process.exitCode = code ?? (signal ? 1 : 0)));
