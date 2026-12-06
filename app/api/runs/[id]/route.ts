import { getOwnerId } from "@/lib/server/auth";
import { fail, json } from "@/lib/server/http";
import { store } from "@/lib/server/store";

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
    output: run.output,
    error: run.error,
    costUsd: Math.round(run.costUsd * 10000) / 10000,
    updatedAt: run.updatedAt,
  });
}
