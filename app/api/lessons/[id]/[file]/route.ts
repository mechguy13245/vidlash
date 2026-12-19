import { artifactDirectory, getJob } from "@/lib/lessons/jobs";
import { withinLibrary } from "@/lib/lessons/http";
import { serveFile } from "@/lib/lessons/serve";

export const runtime = "nodejs";

export function GET(request: Request, { params }: { params: Promise<{ id: string; file: string }> }) {
  return withinLibrary(request, async (owner) => {
    const { id, file } = await params;
    const job = getJob(owner, id);
    return serveFile(request, artifactDirectory(owner, id), file, job.lesson?.title ?? "lesson");
  });
}

export const HEAD = GET;
