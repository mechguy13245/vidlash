import "server-only";
import {
  BILLING_ENV,
  BillingConflict,
  BillingError,
  billingRoutes,
  billingStorage,
  createBilling,
  definePlans,
  MemoryBillingStore,
  PostgresBillingStore,
  postgresJsClient,
  type BillingLog,
  type BillingService,
  type CreditGrant,
  type PaidPeriod,
  type SqlClient,
} from "@/lib/payments";
import { DEFAULT_PLANS } from "@/lib/billing/pricing";
import { databaseSsl } from "@/lib/db/ssl";
import { publicOrigin } from "@/lib/public-origin";
import { getOwnerId } from "@/lib/server/auth";
import { store as ledger, usingMemoryStore } from "@/lib/server/store";

// VidLash's wiring of the shared payments core. A paid month also grants the
// plan's monthly credits and the export entitlement in the same transaction.

/** The existing plan IDs stay, so saved paid periods keep their identity. */
export const VIDLASH_PLANS = definePlans({
  starter: "creator-monthly",
  business: "pro-monthly",
  enterprise: "studio-monthly",
});

const log: BillingLog = (level, message, details) =>
  console[level === "info" ? "log" : level](`[vidlash billing] ${message}`, details ?? {});

function planCredits(planId: string) {
  const plan = DEFAULT_PLANS.find((item) => item.id === planId);
  if (!plan) throw new Error(`Unknown VidLash plan ${planId}`);
  return plan;
}

// Local runs keep app data in memory, so their paid months grant credits in
// the same in-memory ledger. Hosted runs never use this store.
const memoryHooks = {
  async creditsChanged(grant: CreditGrant, delta: number) {
    const kind = delta > 0 ? "purchase" : "adjust";
    await ledger.addLedger({
      userId: grant.userId, delta, kind, reason: "Credit pack",
      idempotencyKey: `credit-pack:${grant.gateway}:${grant.paymentId}:${kind}`,
    });
  },
  async periodRecorded(period: PaidPeriod) {
    const plan = planCredits(period.planId);
    await ledger.addLedger({
      userId: period.userId,
      kind: "purchase",
      delta: plan.credits,
      reason: `${plan.name} monthly credits`,
      idempotencyKey: `paid-month:${period.gateway}:${period.paymentId}`,
    });
  },
  async periodRevoked(period: PaidPeriod) {
    const plan = planCredits(period.planId);
    await ledger.addLedger({
      userId: period.userId,
      kind: "adjust",
      delta: -plan.credits,
      reason: `Reversed (${period.revokedReason ?? "refund"}): ${plan.name} monthly credits`,
      idempotencyKey: `revoke-month:${period.gateway}:${period.paymentId}`,
    });
  },
};

// Connected runs record live paid months through VidLash's private SQL
// functions (scripts/db/subscription-periods.sql and billing.sql). Test-mode
// payments stay in the billing tables and never touch real credits.
export const paidMonthHooks = {
  async planAccess(tx: SqlClient, userId: string, at: string, live: boolean, targetPlanId?: string) {
    if (!live || process.env.VIDLASH_PAID_PERIODS !== "1") return undefined;
    const rows = await tx.query(
      `SELECT 1 FROM vidlash.subscription_periods
       WHERE user_id = $1 AND plan_id = ANY($2::text[]) AND revoked_at IS NULL
         AND starts_at <= $3 AND ends_at > $3
         AND ($4::text IS NULL OR plan_id = $4 OR provider NOT IN ('manual_grant', 'complimentary'))
       LIMIT 1`,
      [userId, DEFAULT_PLANS.map(plan => plan.id), at, targetPlanId ?? null],
    );
    return rows.length > 0;
  },
  async creditsChanged(tx: SqlClient, grant: CreditGrant, delta: number) {
    if (!grant.live) return;
    const kind = delta > 0 ? "purchase" : "adjust";
    const reason = delta > 0 ? "Purchased credits" : "Reversed credit purchase";
    await tx.query(
      `INSERT INTO public.credit_ledger (user_id, delta, kind, reason, idempotency_key)
       VALUES ($1, $2, $3, $4, $5) ON CONFLICT (idempotency_key) DO NOTHING`,
      [grant.userId, delta, kind, reason, `credit-pack:${grant.gateway}:${grant.paymentId}:${kind}`],
    );
  },
  async periodRecorded(tx: SqlClient, period: PaidPeriod) {
    if (!period.live) return;
    // record_paid_month refuses periods that start in the future; a few
    // seconds of clock difference with the gateway must not reject a payment.
    const begins = new Date(Math.min(Date.parse(period.startsAt), Date.now())).toISOString();
    try {
      // Complimentary months have no gateway subscription. End access only
      // inside the verified payment transaction so a failed grant rolls back.
      await tx.query(
        `UPDATE vidlash.subscription_periods SET revoked_at = now()
         WHERE user_id = $1 AND plan_id <> $2 AND revoked_at IS NULL
           AND provider IN ('manual_grant', 'complimentary')
           AND starts_at <= now() AND ends_at > now()`,
        [period.userId, period.planId],
      );
      await tx.query(
        "SELECT vidlash.record_paid_month($1::uuid, $2, $3, $4, $5, $6, $7, $8)",
        [period.userId, period.planId, period.gateway, period.paymentId, period.amountCents, "USD", begins, period.endsAt],
      );
    } catch (error) {
      if (error instanceof Error && /Overlapping paid periods/.test(error.message)) {
        throw new BillingConflict("This account already has an overlapping paid month");
      }
      throw error;
    }
  },
  async periodRevoked(tx: SqlClient, period: PaidPeriod) {
    if (!period.live) return;
    if (period.revokedReason?.startsWith("switched:")) {
      // End access only. A paid plan change is not a refund of monthly credits.
      await tx.query(
        "UPDATE vidlash.subscription_periods SET revoked_at = now() WHERE provider=$1 AND invoice=$2 AND user_id=$3 AND revoked_at IS NULL",
        [period.gateway, period.paymentId, period.userId],
      );
      return;
    }
    await tx.query("SELECT vidlash.revoke_paid_month($1, $2, $3)", [
      period.gateway,
      period.paymentId,
      period.revokedReason ?? "refunded",
    ]);
  },
};

const state = globalThis as typeof globalThis & {
  vidlashBilling?: Promise<BillingService>;
  vidlashBillingMemory?: MemoryBillingStore;
};

async function build(): Promise<BillingService> {
  const storage = billingStorage();
  if (storage === "unavailable" || (storage === "memory" && !usingMemoryStore())) {
    throw new BillingError(
      503,
      "billing_unavailable",
      "Checkout is not available yet. No payment was taken.",
    );
  }
  let store;
  if (storage === "memory") {
    store = state.vidlashBillingMemory ??= new MemoryBillingStore(memoryHooks);
  } else {
    const { default: postgres } = await import("postgres");
    const url = process.env[BILLING_ENV.database]!;
    const host = new URL(url).hostname.replace(/^\[|\]$/g, "");
    const sql = postgres(url, {
      // Same pooler settings as the app connection (see lib/db/index.ts).
      prepare: false,
      max: 2,
      idle_timeout: 20,
      connect_timeout: 10,
      // A local rehearsal database has no TLS; hosted Supabase always does.
      ssl: ["localhost", "127.0.0.1", "::1"].includes(host) ? false : databaseSsl(),
    });
    store = new PostgresBillingStore(postgresJsClient(sql), "vidlash", paidMonthHooks);
  }
  return createBilling({ app: "vidlash", plans: VIDLASH_PLANS, store, log });
}

/** The configured billing service, created once per server instance. */
export function billing(): Promise<BillingService> {
  return (state.vidlashBilling ??= build().catch((error: unknown) => {
    delete state.vidlashBilling;
    throw error;
  }));
}

async function billingUser() {
  if (process.env.VIDLASH_OFFLINE === "1") {
    const id = await getOwnerId();
    return id ? { id } : null;
  }
  // Use the same verified identity for ownership and checkout prefill.
  try {
    const { createClient } = await import("@/lib/supabase/server");
    const { data } = await (await createClient()).auth.getUser();
    return data.user ? { id: data.user.id, email: data.user.email ?? null } : null;
  } catch {
    return null;
  }
}

export const billingHandlers = billingRoutes({
  service: billing,
  user: billingUser,
  origin: () => publicOrigin,
  cancelPath: "/?billing=cancelled",
  portalReturnPath: "/",
  log,
});
