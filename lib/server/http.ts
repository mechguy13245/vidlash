import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status });
export const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

export async function parseBody<S extends z.ZodType>(request: Request, schema: S) {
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

/** Sending to Inngest fails fast when the dev server isn't running; say how to fix it. */
export function inngestUnavailable(error: unknown) {
  console.error("[vidlash] inngest send failed", error);
  return fail(
    503,
    process.env.NODE_ENV === "development"
      ? "The job runner isn't reachable. Start it with `npm run inngest:dev`."
      : "The job runner is unavailable. Try again in a minute.",
  );
}
