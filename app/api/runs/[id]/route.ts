import { getOwnerId } from "@/lib/server/auth";
import { fail, json } from "@/lib/server/http";
import { store, type RunRecord } from "@/lib/server/store";

// Never forward stored media URLs, even from a legacy run with a public poster.
function videoPreview(run: RunRecord) {
  if (run.status !== "done") return null;
  const output = run.output as { videoUrl?: string; seconds?: number } | null;
  const lesson = `/api/lessons/${run.id}`;
  const local = output?.videoUrl === lesson + "/video.mp4";
  return {
    videoUrl: local ? lesson + "/video.mp4" : `/api/runs/${run.id}/preview`,
    posterUrl: local ? lesson + "/poster.jpg" : null,
    seconds: typeof output?.seconds === "number" ? output.seconds : 0,
  };
}

/** Status and output of a script or scene run. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getOwnerId();
  if (!userId) return fail(401, "Sign in first.");
  const { id } = await params;
  const run = await store.getRun(id);
  if (!run || run.userId !== userId) return fail(404, "Run not found.");
  return json({
    id: run.id,
    kind: run.kind,
    projectId: run.projectId,
    sceneId: run.sceneId,
    status: run.status,
    stage: run.stage,
    progress: run.progress,
    output: run.kind === "video" ? videoPreview(run) : run.output,
    error: run.kind === "video" && run.error ? "Could not finish the video. Please try again." : run.error,
    costUsd: Math.round(run.costUsd * 10000) / 10000,
    updatedAt: run.updatedAt,
  });
}
