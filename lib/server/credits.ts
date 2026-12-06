import "server-only";
import { STARTING_CREDITS } from "@/lib/billing/pricing";
import { store } from "@/lib/server/store";

/**
 * Credit operations. The ledger is the only source of truth: the client's
 * number is just a display copy refreshed from GET /api/credits.
 */

/** Welcome credits, granted once per user the first time their balance is read or spent. */
export async function ensureSignupGrant(userId: string) {
  await store.addLedger({
    userId,
    delta: STARTING_CREDITS,
    kind: "grant",
    reason: "Welcome credits",
    idempotencyKey: `grant:signup:${userId}`,
  });
}

export async function getBalance(userId: string) {
  await ensureSignupGrant(userId);
  return store.balance(userId);
}

/** Charges a run. Safe to retry: a run is only ever charged once. */
export async function chargeRun(userId: string, runId: string, credits: number, reason: string) {
  await ensureSignupGrant(userId);
  return store.spend({ userId, runId, delta: -credits, kind: "spend", reason, idempotencyKey: `spend:${runId}` });
}

/** Gives back whatever a failed run was charged. Safe to call more than once. */
export async function refundRun(runId: string, why = "failed") {
  const charge = await store.findLedger(`spend:${runId}`);
  if (!charge || charge.delta >= 0) return false;
  return store.addLedger({
    userId: charge.userId,
    runId,
    delta: -charge.delta,
    kind: "refund",
    reason: `Refund (${why}): ${charge.reason}`,
    idempotencyKey: `refund:${runId}`,
  });
}
