/** On persistent hosts, queued jobs and expired videos must not depend on a page visit. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.VIDLASH_OFFLINE === "1" && process.env.VIDLASH_WORKER === "1") {
    const { watchQueue } = await import("./lib/lessons/worker");
    watchQueue();
  }
}
