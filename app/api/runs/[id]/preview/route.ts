import { z } from "zod";
import { LessonError } from "@/lib/lessons/author";
import { readStudioVideo } from "@/lib/media/storage";
import { getOwnerId } from "@/lib/server/auth";
import { isPrivateVideo } from "@/lib/server/export-media";
import { fail } from "@/lib/server/http";
import { store } from "@/lib/server/store";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const owner = await getOwnerId();
  if (!owner) return fail(401, "Sign in first.");
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return fail(404, "Video not found.");
  const run = await store.getRun(id);
  if (!run || run.userId !== owner || !isPrivateVideo(run)) return fail(404, "Video not found.");
  try {
    return await readStudioVideo(run.id, request);
  } catch (error) {
    if (error instanceof LessonError) return fail(error.status, error.message);
    return fail(503, "Preview unavailable. Try again shortly.");
  }
}

export const HEAD = GET;
