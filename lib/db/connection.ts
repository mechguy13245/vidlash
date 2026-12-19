export function isDatabaseConfigured() {
  if (process.env.VIDLASH_OFFLINE === "1") return false;
  const url = process.env.DATABASE_URL;
  return Boolean(url && !/\[YOUR-PASSWORD\]|YOUR_PASSWORD/.test(url));
}

export function getDatabaseUrl() {
  if (!isDatabaseConfigured()) {
    throw new Error(
      "Replace the password placeholder in DATABASE_URL in .env before using the database.",
    );
  }

  const value = process.env.DATABASE_URL!;
  const url = new URL(value);
  if (!["postgres:", "postgresql:"].includes(url.protocol)) {
    throw new Error("DATABASE_URL must be a PostgreSQL connection string.");
  }
  return value;
}
