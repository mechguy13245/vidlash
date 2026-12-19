import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: ".env", quiet: true });

export default defineConfig({
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  // Scope introspection to the legacy VidLash objects in the shared schema.
  schemaFilter: ["public"],
  tablesFilter: [
    "profiles",
    "projects",
    "pipeline_runs",
    "llm_calls",
    "credit_plans",
    "credit_purchases",
    "credit_ledger",
  ],
  dbCredentials: { url: process.env.DATABASE_URL! },
});
