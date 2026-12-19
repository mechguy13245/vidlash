import "server-only";
import { after } from "next/server";
import { EVENTS, inngest } from "@/lib/inngest/client";
import { store, type RunKind } from "./store";
import { refundRun } from "./credits";
import { teachingStudioEnabled } from "./teaching-studio";

export async function dispatchRun(runId: string, userId: string, kind: RunKind) {
  if (process.env.VIDLASH_OFFLINE === "1") {
    after(async () => {
      try {
        const { runLocalStudio } = await import("./local-studio");
        await runLocalStudio(runId, userId, kind);
      } catch (error) {
        await refundRun(runId, "local generation failed");
        const message =
          error instanceof Error && error.name === "LessonError"
            ? error.message
            : "Could not finish local generation. Check your inputs and retry.";
        console.error("[studio] local job failed", runId, error instanceof Error ? error.name : "Error");
        await store.updateRun(runId, { status: "failed", stage: "Failed", error: message });
      }
    });
    return;
  }
  if (teachingStudioEnabled()) {
    await inngest.send({ id: runId, name: EVENTS.teachingStudioRequested, data: { runId, userId, kind } });
    return;
  }
  const events = {
    script: EVENTS.scriptRequested,
    assets: EVENTS.assetsRequested,
    video: EVENTS.videoRequested,
  };
  await inngest.send({ id: runId, name: events[kind], data: { runId, userId } });
}
