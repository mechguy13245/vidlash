import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status });
export const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

export async function parseBody<S extends z.ZodType>(request: Request, schema: S) {
  const origin = request.headers.get("origin");
  if ((origin && origin !== new URL(request.url).origin && (!URL.canParse(origin) || new URL(origin).host !== request.headers.get("host"))) || request.headers.get("sec-fetch-site") === "cross-site") return { error: fail(403, "Open the studio directly.") } as const;
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return { error: fail(415, "Send a JSON request.") } as const;
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { error: fail(400, "Send a JSON body.") } as const;
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: fail(400, `Invalid ${issue?.path.join(".") || "body"}: ${issue?.message ?? ""}`) } as const;
  }
  return { data: parsed.data as z.infer<S> } as const;
}

/** A confirmed dispatch failure is safe to retry with a new request key. */
export function inngestUnavailable(error: unknown) {
  console.error("[vidlash] inngest send failed", error);
  return json({ error: "Studio is unavailable. Try again shortly.", code: "not_dispatched" }, 503);
}
