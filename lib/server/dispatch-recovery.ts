import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { getDatabase } from "../db";

export const SUBMITTING = "Submitting";
export const DISPATCH_FAILED = "Job runner unavailable";
export const BILLING_INTERRUPTED = "Billing interrupted";

/**
 * The run row is durable before the debit. A request may disappear before it
 * can report a failed handoff, or after marking failure but before refunding.
 * Only expire unacknowledged submissions, never acknowledged queue backlog.
 */
export async function recoverStudioDispatch(db: { execute(query: SQL): PromiseLike<unknown> } = getDatabase()) {
  await db.execute(sql`UPDATE public.pipeline_runs
    SET status='failed',error=${DISPATCH_FAILED},updated_at=now()
    WHERE status='queued' AND stage=${SUBMITTING} AND updated_at < now() - interval '10 minutes'`);
  // Reuse refundRun's unique key so replay and background repair can race safely.
  await db.execute(sql`INSERT INTO public.credit_ledger(user_id,run_id,delta,kind,reason,idempotency_key)
    SELECT r.user_id,r.id,-s.delta,'refund','Refund (submission interrupted): ' || s.reason,'refund:' || r.id::text
    FROM public.pipeline_runs r JOIN public.credit_ledger s ON s.idempotency_key='spend:' || r.id::text
      AND s.user_id=r.user_id AND s.run_id=r.id AND s.kind='spend' AND s.delta<0
    WHERE r.status='failed' AND r.error IN (${BILLING_INTERRUPTED},${DISPATCH_FAILED})
      AND NOT EXISTS (SELECT 1 FROM public.credit_ledger f WHERE f.idempotency_key='refund:' || r.id::text)
    LIMIT 100 ON CONFLICT (idempotency_key) DO NOTHING`);
}
