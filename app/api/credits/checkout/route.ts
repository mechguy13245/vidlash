import { z } from "zod";
import { getOwnerId } from "@/lib/server/auth";
import { getBalance } from "@/lib/server/credits";
import { fail, json, parseBody } from "@/lib/server/http";
import { store, usingMemoryStore } from "@/lib/server/store";

const Body = z.object({ planId: z.string().min(1).max(40) });

export async function POST(request: Request) {
  const userId = await getOwnerId();
  if (!userId) return fail(401, "Sign in to see your credits.");
  const body = await parseBody(request, Body);
  if (body.error) return body.error;

  // No provider, invoice or persistent ledger is involved in a test refill.
  if (process.env.VIDLASH_OFFLINE === "1" && usingMemoryStore() && body.data.planId === "local-test") {
    const key = request.headers.get("Idempotency-Key");
    if (!key || !z.string().uuid().safeParse(key).success) return fail(400, "A request ID is required.");
    const added = await store.addLedger({
      userId,
      delta: 50,
      kind: "grant",
      reason: "Free test refill",
      idempotencyKey: "test:" + userId + ":" + key,
    });
    return json({ test: true, added: added ? 50 : 0, balance: await getBalance(userId) });
  }
  return json({ error: "Purchases are unavailable.", code: "checkout_unavailable" }, 501);
}
