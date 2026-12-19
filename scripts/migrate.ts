import { config } from "dotenv";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { migrationUrl } from "./db/migration-url";
import { databaseSsl } from "../lib/db/ssl";

config({ path: ".env", quiet: true });

async function main() {
  const url = migrationUrl();
  const client = postgres(url, {
    prepare: false,
    max: 1,
    ssl: databaseSsl(),
    connect_timeout: 10,
  });
  try {
    await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
    console.log("Database migrations applied.");
  } finally {
    await client.end();
  }
}

main().catch(() => {
  console.error(
    "Migrations were not applied. Verify the migration credential and project in docs/shared-supabase.md.",
  );
  process.exitCode = 1;
});
