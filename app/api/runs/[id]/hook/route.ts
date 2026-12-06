import { z } from "zod";
import { inngest, EVENTS } from "@/lib/inngest/client";
import { getOwnerId } from "@/lib/server/auth";
import { fail, inngestUnavailable, json, parseBody } from "@/lib/server/http";
import { store } from "@/lib/server/store";

const Body = z.object({
  hookId: z.string().max(20),
  /** Optional edit of the hook's spoken line. */
  spoken: z.string().trim().max(120).optional(),
});

/** Resumes a script run that is waiting for the user to pick (and optionally edit) a hook. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getOwnerId();
  if (!userId) return fail(401, "Sign in first.");
  const { id } = await params;
  const run = await store.getRun(id);
  if (!run || run.userId !== userId) return fail(404, "Run not found.");
  if (run.status !== "awaiting_input") return fail(409, "This run is not waiting for a hook.");
  const body = await parseBody(request, Body);
  if (body.error) return body.error;
  await store.updateRun(id, { status: "running", stage: "writing script" });
  try {
    await inngest.send({ name: EVENTS.hookSelected, data: { runId: id, ...body.data } });
  } catch (error) {
    await store.updateRun(id, { status: "awaiting_input", stage: "pick a hook" });
    return inngestUnavailable(error);
  }
  return json({ ok: true }, 202);
}
