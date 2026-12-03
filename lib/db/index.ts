import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getDatabaseUrl } from "./connection";
import * as schema from "./schema";

function connectDatabase() {
  const client = postgres(getDatabaseUrl(), {
    prepare: false,
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
    ssl: "require",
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
