import "server-only";
import { getOwnerId } from "@/lib/server/auth";
import { libraryId } from "@/lib/server/visitor";
import { after } from "next/server";
import { LessonError } from "./author";

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function withinLibrary(request: Request, handler: (owner: string) => Promise<Response>) {
  try {
    if (request.method !== "GET" && request.method !== "HEAD") {
      const origin = request.headers.get("origin");
      if (
        request.headers.get("sec-fetch-site") === "cross-site" ||
        (origin && (!URL.canParse(origin) || new URL(origin).host !== request.headers.get("host")))
      )
        throw new LessonError("Open VidLash directly to make changes.", 403);
    }
    const owner = await getOwnerId();
    if (!owner && request.method !== "GET" && request.method !== "HEAD")
      return json({ error: "Sign in before starting a video.", code: "sign_in" }, 401);
    return await handler(owner ?? await libraryId());
  } catch (error) {
    if (error instanceof LessonError) return json({ error: error.message }, error.status);
    console.error("[lessons] library error", error instanceof Error ? error.name : "unexpected");
    return json({ error: "Video storage is unavailable. Try again shortly." }, 503);
  }
}

export async function readBody(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json")
    throw new LessonError("Send a JSON request.", 415);
  const reader = request.body?.getReader();
  if (!reader) throw new LessonError("Enter a question.", 400);
  const chunks = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 24_000) {
      await reader.cancel();
      throw new LessonError("Shorten the prompt or script.", 413);
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    throw new LessonError("Invalid request data.", 400);
  }
}

// Requests only dispatch hosted work. Inngest's scheduled recovery closes the
// gap if the process ends after committing a job but before sending its event.
export function schedule(jobId?: string) {
  if (!jobId && process.env.VIDLASH_OFFLINE !== "1") return;
  after(async () => {
    try {
      if (process.env.VIDLASH_OFFLINE === "1") {
        await (await import("./worker")).drainQueue();
      } else if (jobId) {
        const { wakeLessonQueue } = await import("./dispatch");
        await wakeLessonQueue(jobId);
      }
    } catch (error) {
      console.error("[lessons] dispatch failed", error instanceof Error ? error.name : "Error");
    }
  });
}
