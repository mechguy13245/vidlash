/** Read-only. Prints only audit outcomes. Never print a client error or its URL. */
import { config } from "dotenv";
import { readFileSync } from "node:fs";
import postgres from "postgres";

config({ path: ".env", quiet: true });
async function check() {
  if (process.env.VIDLASH_OFFLINE === "1" || !process.env.DATABASE_URL) throw Error();
  const ca = process.env.VIDLASH_DATABASE_CA_FILE;
  const client = postgres(process.env.DATABASE_URL, {
    prepare: false,
    max: 1,
    connect_timeout: 10,
    onnotice: () => {},
    ssl: ca ? { ca: readFileSync(ca), rejectUnauthorized: true } : { rejectUnauthorized: true },
  });
  try {
    await client.begin("read only", async (tx) => {
      const [role] = await tx`select current_user = 'vidlash_app' as limited`;
      if (!role.limited) throw Error();
      const query = readFileSync(new URL("./check-runtime.sql", import.meta.url), "utf8");
      const issues = await tx.unsafe(query);
      for (const issue of issues) console.error(issue.failure);
      if (issues.length) throw Error();
      console.log("PASS restricted VidLash login, table grants, RLS and schema separation");
    });
  } finally {
    await client.end();
  }
}
check().catch(() => {
  console.error("Could not confirm VidLash access. Check the CA file, runtime role and table grants.");
  process.exitCode = 1;
});
