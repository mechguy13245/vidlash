import "server-only";
import { budget, readUsage, type Usage } from "./usage";

let cached: { usage: Usage; checked: number } | undefined;
let pending: Promise<Usage | undefined> | undefined;

async function refresh() {
  try {
    const usage = await readUsage(process.env.INNGEST_SIGNING_KEY ?? "");
    cached = { usage, checked: Date.now() };
    const { level, blocked } = budget(usage);
    if (level || blocked) console.warn("[inngest] execution budget", { level, blocked, used: usage.used, limit: usage.limit });
    return usage;
  } catch {
    console.error("[inngest] could not verify execution capacity");
    const now = Date.now();
    if (cached && cached.usage.end > now && now - cached.checked < 600_000) return cached.usage;
  }
}

// Read before a new submission, never while holding the queue's database lock.
// Existing work, recovery, refunds and downloads do not need admission.
export async function hasGenerationCapacity() {
  if (process.env.VIDLASH_OFFLINE === "1" || process.env.VERCEL_ENV !== "production") return true;
  const now = Date.now();
  const usage = cached && cached.usage.end > now && now - cached.checked < 60_000
    ? cached.usage
    : await (pending ??= refresh().finally(() => { pending = undefined; }));
  return !!usage && !budget(usage).blocked;
}
