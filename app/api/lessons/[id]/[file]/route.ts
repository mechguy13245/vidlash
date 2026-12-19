import { previewArtifact } from "@/lib/lessons/service";
import { withinLibrary } from "@/lib/lessons/http";

export const runtime = "nodejs";

export function GET(request: Request, { params }: { params: Promise<{ id: string; file: string }> }) {
  return withinLibrary(request, async (owner) => {
    const { id, file } = await params;
    return previewArtifact(owner, id, request, file);
  });
}

export const HEAD = GET;
