import { canGenerate, LessonError, RequestBody } from "@/lib/lessons/author";
import { startIdea, expireJobs, listJobs } from "@/lib/lessons/service";
import { json, readBody, schedule, withinLibrary } from "@/lib/lessons/http";
import { EXAMPLES } from "@/lib/lessons/types";

export const runtime = "nodejs";
export const maxDuration = 300;

export function GET(request: Request) {
  return withinLibrary(request, async (owner) => {
    schedule();
    return json({ jobs: await listJobs(owner), generation: canGenerate(owner), examples: EXAMPLES });
  });
}

export function POST(request: Request) {
  return withinLibrary(request, async (owner) => {
    const parsed = RequestBody.safeParse(await readBody(request));
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      throw new LessonError(
        field === "prompt"
          ? "Use 2 to 1,000 characters for your question or title."
          : field === "notes"
            ? "Enter a script of up to 2,000 characters."
            : "Invalid lesson request.",
        400,
      );
    }
    await expireJobs();
    const job = await startIdea(owner, parsed.data);
    if (job.status === "queued") schedule(job.id);
    return json({ job }, job.status === "queued" || job.status === "running" ? 202 : 200);
  });
}
