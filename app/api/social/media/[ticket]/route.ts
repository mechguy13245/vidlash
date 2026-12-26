import { ownedArtifacts } from "@/lib/lessons/jobs-postgres";
import { readLessonArtifact } from "@/lib/lessons/artifacts";
import { readMediaTicket } from "@/lib/social/security";

type Context = { params: Promise<{ ticket: string }> };

export async function GET(request: Request, { params }: Context) {
  const access = readMediaTicket((await params).ticket);
  if (!access) return new Response(null, { status: 404 });
  try {
    const { manifest } = await ownedArtifacts(access.owner, access.id);
    return await readLessonArtifact(request, manifest, "video.mp4", "reel");
  } catch { return new Response(null, { status: 404 }); }
}

export const HEAD = GET;
