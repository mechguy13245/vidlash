// Also used by the standalone operator monitor. No SDK calls or events.
export type Usage = { used: number; limit: number; start: number; end: number };

export async function readUsage(key: string): Promise<Usage> {
  if (!key.trim()) throw new Error("Usage credentials unavailable");
  const response = await fetch("https://api.inngest.com/v2/account/usage", {
    headers: { Authorization: "Bearer " + key.trim() },
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error("Usage read failed");
  const { data } = await response.json();
  const used = Number(data.executions);
  const limit = Number(data.executionCap?.limit ?? data.executionsLimit);
  const start = Date.parse(data.periodStart);
  const end = Date.parse(data.periodEnd);
  const now = Date.now();
  if (data.executions == null || data.executions === "" || !Number.isSafeInteger(used) || used < 0 ||
      !Number.isSafeInteger(limit) || limit <= 0 || !(start <= now && now < end)) {
    throw new Error("Invalid usage period or count");
  }
  return { used, limit, start, end };
}

export function budget(usage: Usage, now = Date.now()) {
  const { used, limit, end } = usage;
  const level = [100, 85, 70, 50].find(percent => used * 100 >= limit * percent) ?? 0;
  // Round up both schedules. Leave another 5% for active jobs, retries and reporting lag.
  const hours = (end - now) / 3_600_000;
  const reserve = Math.ceil(hours * 4) * 3 + Math.ceil(hours) * 2 + Math.ceil(limit * 0.05);
  return { level, reserve, blocked: used + reserve >= limit };
}
