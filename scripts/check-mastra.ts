/** Write one metadata-only connection test and read it back from the selected project. */
import { setTimeout as delay } from "node:timers/promises";
import { beginTrace, closeTraces } from "../lib/server/traces";

async function main() {
  const trace = await beginTrace("connection.check");
  if (!trace) throw Error("Could not start a Mastra trace.");
  trace.finish("completed");
  await closeTraces();
  const token = process.env.MASTRA_PLATFORM_ACCESS_TOKEN!;
  const project = process.env.MASTRA_PROJECT_ID!;
  for (const ms of [1000, 2000, 4000, 8000, 10000]) {
    await delay(ms);
    const response = await fetch("https://observability.mastra.ai/api/observability/traces/" + trace.id, {
      headers: { Authorization: "Bearer " + token, "X-Mastra-Project-Id": project },
      signal: AbortSignal.timeout(12000),
      redirect: "error",
    });
    if (response.status === 404) continue;
    if (!response.ok) throw Error("Mastra trace read returned HTTP " + response.status);
    const data = JSON.stringify(await response.json());
    if (data.includes(trace.id) && data.includes("vidlash.connection.check")) {
      console.log("PASS Mastra returned the connection trace for this project.", trace.id);
      return;
    }
  }
  throw Error("Could not confirm the connection trace. Check project access and ingestion.");
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Mastra connection check failed.");
  process.exitCode = 1;
});
