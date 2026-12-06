import { getOwnerId } from "@/lib/server/auth";
import { getBalance } from "@/lib/server/credits";
import { fail, json } from "@/lib/server/http";
import { store } from "@/lib/server/store";

/** The signed-in user's balance and recent ledger (first call grants the welcome credits). */
export async function GET() {
  const userId = await getOwnerId();
  if (!userId) return fail(401, "Sign in to see your credits.");
  const balance = await getBalance(userId);
  const ledger = await store.ledger(userId, 20);
  return json({
    balance,
    ledger: ledger.map(({ id, delta, kind, reason, runId, createdAt }) => ({ id, delta, kind, reason, runId, createdAt })),
  });
}
