import { z } from "zod";
import { FEEDBACK } from "@/lib/lessons/types";
import { deleteJob, getJob, setFeedback } from "@/lib/lessons/service";
import { json, readBody, schedule, withinLibrary } from "@/lib/lessons/http";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export function GET(request: Request, { params }: Context) {
  return withinLibrary(request, async (owner) => {
    const job = await getJob(owner, (await params).id);
    schedule();
    return json({ job });
  });
}

export function DELETE(request: Request, { params }: Context) {
  return withinLibrary(request, async (owner) => {
    const flags = new URL(request.url).searchParams.getAll("cancel");
    if (flags.length && (flags.length !== 1 || flags[0] !== "1")) {
      return json({ error: "Use ?cancel=1 to cancel a video in progress." }, 400);
    }
    const cancel = flags.length === 1;
    await deleteJob(owner, (await params).id, { cancel });
    schedule();
    return json({ ok: true });
  });
}

const feedbackBody = z.object({ feedback: z.enum(FEEDBACK).nullable() }).strict();
export async function PATCH(request: Request, { params }: Context) {
  return withinLibrary(request, async (owner) => {
    const result = feedbackBody.safeParse(await readBody(request));
    if (!result.success) return json({ error: "Choose a feedback option or clear the rating." }, 400);
    return json({ feedback: await setFeedback(owner, (await params).id, result.data.feedback) });
  });
}
