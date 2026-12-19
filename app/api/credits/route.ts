import { billingSandbox, subscription } from "@/lib/server/subscriptions";
import { getOwnerId } from "@/lib/server/auth";
import { getBalance } from "@/lib/server/credits";
import { fail, json } from "@/lib/server/http";
import { store, usingMemoryStore } from "@/lib/server/store";

/** The signed-in user's balance and recent ledger (first call grants the welcome credits). */
export async function GET() {
  const userId = await getOwnerId();
  if (!userId) return fail(401, "Sign in to see your credits.");
  if (process.env.VIDLASH_OFFLINE !== "1" && usingMemoryStore()) return fail(503, "Billing is unavailable.");
  const balance = await getBalance(userId);
  const ledger = await store.ledger(userId, 20);
  const period = await subscription(userId);
  return json({
    balance, paid: !!period, period, sandbox: billingSandbox(),
    ledger: ledger.map(({ id, delta, kind, reason, runId, createdAt }) => ({ id, delta, kind, reason, runId, createdAt })),
  });
}
