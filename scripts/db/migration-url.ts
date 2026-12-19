import { parse } from "dotenv";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { getDatabaseUrl, isSupabaseHost } from "../../lib/db/connection";

// Only the migration CLI imports this file. Never load owner credentials in
// Next, including during build, or fall back to an unrelated database.
export function migrationUrl() {
  if (process.env.VIDLASH_OFFLINE === "1") throw Error("Database migrations are offline.");
  const runtime = new URL(process.env.DATABASE_URL ?? "");
  if (!isSupabaseHost(runtime)) return getDatabaseUrl();
  const value =
    process.env.VIDLASH_MIGRATION_DATABASE_URL ||
    parse(readFileSync(join(homedir(), ".config", "vidlash", "migrations.env")))
      .VIDLASH_MIGRATION_DATABASE_URL;
  const owner = new URL(value);
  if (
    !["postgresql:", "postgres:"].includes(owner.protocol) ||
    owner.hostname !== runtime.hostname ||
    owner.pathname !== runtime.pathname ||
    owner.username.split(".").slice(1).join(".") !== runtime.username.split(".").slice(1).join(".") ||
    owner.username.split(".")[0] === "vidlash_app"
  )
    throw Error("Migration connection does not match this VidLash project.");
  return value;
}
