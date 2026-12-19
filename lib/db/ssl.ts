import { readFileSync } from "node:fs";

export function databaseSsl() {
  const certificate = process.env.VIDLASH_DATABASE_CA;
  if (certificate) return { ca: certificate, rejectUnauthorized: true };
  const file = process.env.VIDLASH_DATABASE_CA_FILE;
  return file ? { ca: readFileSync(/*turbopackIgnore: true*/ file), rejectUnauthorized: true } : "require";
}
