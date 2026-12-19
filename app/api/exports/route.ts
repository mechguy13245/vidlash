import { z } from "zod";
import { exportCost } from "@/lib/billing/pricing";
import { LessonError } from "@/lib/lessons/author";
import { getOwnerId } from "@/lib/server/auth";
import { getBalance } from "@/lib/server/credits";
import { exportMedia } from "@/lib/server/export-media";
import { prepareExportBody, ExportCancelledError, ExportValidationError, type PreparedExport } from "@/lib/server/export-body";
import { fail, json, parseBody } from "@/lib/server/http";
import { store } from "@/lib/server/store";
import { subscription } from "@/lib/server/subscriptions";

export const runtime = "nodejs";
export const maxDuration = 300;
const Body = z.object({
  id: z.string().uuid(),
  file: z.enum(["video.mp4", "transcript.txt", "captions.vtt"]),
}).strict();

export async function POST(request: Request) {
  const owner = await getOwnerId();
  if (!owner) return fail(401, "Sign in to export.");
  const key = z.string().uuid().safeParse(request.headers.get("Idempotency-Key"));
  if (!key.success) return fail(400, "An export request ID is required.");
  const parsed = await parseBody(request, Body);
  if (parsed.error) return parsed.error;
  const { id, file } = parsed.data;
  const cost = exportCost(file);
  const idempotencyKey = "export:" + owner + ":" + key.data;
  const alreadySent = () => json({ code: "already_exported", error: "This export was already processed. Check your downloads." }, 409);
  const insufficient = (balance: number) => json({
    code: "insufficient_credits", error: `Export needs ${cost} credits. You have ${balance}.`, needed: cost, balance,
  }, 402);

  let prepared: PreparedExport | undefined;
  let delivered = false;
  try {
    if (!await subscription(owner))
      return json({ code: "paid_plan_required", error: "A paid plan is required to export." }, 402);
    if (await store.findLedger(idempotencyKey)) return alreadySent();
    const balance = await getBalance(owner);
    if (balance < cost) return insufficient(balance);

    // Validate the entire source before charging. Large masters use a private
    // temporary descriptor instead of retaining the whole video in memory.
    const media = await exportMedia(owner, id, file);
    if (media.status !== 200 || !media.body) {
      await media.body?.cancel();
      return fail(503, "The file isn't ready. No credits were used.");
    }
    prepared = await prepareExportBody(media, { signal: request.signal });
    if (request.signal.aborted) return fail(409, "Export cancelled.");
    const name = "vidlash-" + id.slice(0, 8) + "-" + file;
    const response = new Response(prepared.body, { headers: {
      "Content-Type": media.headers.get("Content-Type") ?? "application/octet-stream",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "Content-Length": String(prepared.byteLength),
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
    } });
    // The plan may have ended while fetching a remote master.
    if (!await subscription(owner))
      return json({ code: "paid_plan_required", error: "Renew your plan to export." }, 402);
    if (request.signal.aborted) return fail(409, "Export cancelled.");
    const spent = await store.spend({
      userId: owner, idempotencyKey, delta: -cost, kind: "spend",
      reason: "Export · " + file + " · " + id.slice(0, 8),
    });
    if (!spent.ok) return insufficient(spent.balance);
    if (spent.replayed) return alreadySent();
    response.headers.set("X-Credits-Remaining", String(spent.balance));
    delivered = true;
    return response;
  } catch (error) {
    if (error instanceof ExportCancelledError) return fail(409, error.message);
    if (error instanceof ExportValidationError) return fail(503, error.message);
    if (error instanceof LessonError) return fail(error.status, error.message);
    return fail(503, "Export unavailable. Check your balance and downloads before retrying.");
  } finally {
    if (!delivered) await prepared?.dispose().catch(() => console.error("[exports] temporary cleanup failed"));
  }
}
