import { artifactDirectory } from "@/lib/lessons/jobs";
import { withinLibrary } from "@/lib/lessons/http";
import { servePreview } from "@/lib/lessons/serve";

export const runtime = "nodejs";

export function GET(request: Request, { params }: { params: Promise<{ id: string; file: string }> }) {
  return withinLibrary(request, async (owner) => {
    const { id, file } = await params;
    return servePreview(request, artifactDirectory(owner, id), file);
  });
}

export const HEAD = GET;
