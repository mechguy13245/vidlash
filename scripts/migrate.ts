import { config } from "dotenv";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { getDatabaseUrl } from "../lib/db/connection";

config({ path: ".env", quiet: true });

async function main() {
  const url = getDatabaseUrl();
  const client = postgres(url, {
    prepare: false,
    max: 1,
    ssl: "require",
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
    "Migrations were not applied. Set the real database password in .env and check database connectivity and permissions.",
  );
  process.exitCode = 1;
});
