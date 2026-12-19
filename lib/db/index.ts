import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getDatabaseUrl } from "./connection";
import { databaseSsl } from "./ssl";
import * as schema from "./schema";

function connectDatabase() {
  const client = postgres(getDatabaseUrl(), {
    // Supabase's transaction pooler (port 6543) can't take pipelined queries:
    // concurrent statements on one connection hang. One query in flight per
    // connection, and no prepared statements.
    prepare: false,
    max_pipeline: 1,
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
    ssl: databaseSsl(),
  });
  return drizzle(client, { schema });
}

const globalDatabase = globalThis as unknown as {
  vidlashDatabase?: ReturnType<typeof connectDatabase>;
};

export function getDatabase() {
  globalDatabase.vidlashDatabase ??= connectDatabase();
  return globalDatabase.vidlashDatabase;
}
