import "server-only";
import { sql } from "drizzle-orm";
import { DEFAULT_PLANS, type CreditPlan } from "@/lib/billing/pricing";
import { store, usingMemoryStore } from "./store";

type Period = { planId: string; startsAt: string; endsAt: string };
const state = globalThis as typeof globalThis & { vidlashTestPeriods?: Map<string, Period> };
const periods = (state.vidlashTestPeriods ??= new Map<string, Period>());

// Only explicitly enabled, disposable, offline builds can simulate a receipt.
export function billingSandbox() {
  return process.env.VIDLASH_OFFLINE === "1" && usingMemoryStore() &&
    process.env.VIDLASH_TEST_BILLING === "1" && !process.env.VERCEL;
}

export function validPeriod(period: Period | undefined, now = Date.now()) {
  return period && DEFAULT_PLANS.some(plan => plan.id === period.planId) &&
    Date.parse(period.startsAt) <= now && now < Date.parse(period.endsAt) ? period : null;
}

export async function subscription(userId: string) {
  if (usingMemoryStore()) {
    const simulated = billingSandbox() ? validPeriod(periods.get(userId)) : null;
    return simulated ?? (await checkoutPeriod(userId));
  }
  // Connected accounts read live paid months recorded by the billing
  // webhook through vidlash.record_paid_month (lib/billing/payments.ts).
  if (process.env.VIDLASH_PAID_PERIODS !== "1") return null;
  const { getDatabase } = await import("@/lib/db");
  const rows = await getDatabase().execute<Period>(sql`
    SELECT plan_id AS "planId", starts_at AS "startsAt", ends_at AS "endsAt"
    FROM vidlash.subscription_periods
    WHERE user_id = ${userId} AND revoked_at IS NULL
      AND starts_at <= now() AND now() < ends_at
    ORDER BY ends_at DESC LIMIT 1`);
  return validPeriod(rows[0]);
}

/** Local runs: a month paid through a test-mode checkout, kept in memory. */
async function checkoutPeriod(userId: string) {
  const { billing } = await import("@/lib/billing/payments");
  const service = await billing().catch(() => null);
  if (!service) return null;
  const period = await service.store.activePeriod(userId, new Date().toISOString(), service.live);
  return period ? validPeriod({ planId: period.planId, startsAt: period.startsAt, endsAt: period.endsAt }) : null;
}

export async function simulatePeriod(userId: string, plan: CreditPlan, key: string) {
  if (!billingSandbox()) throw new Error("Test billing is disabled.");
  const now = new Date();
  const added = await store.addLedger({
    userId, kind: "purchase", delta: plan.credits, reason: "Test month · " + plan.name,
    idempotencyKey: "test-month:" + userId + ":" + key,
  });
  if (added) {
    const end = new Date(now);
    // Clamp dates such as January 31 to the last day of the next month.
    end.setUTCMonth(now.getUTCMonth() + 2, 0);
    end.setUTCDate(Math.min(now.getUTCDate(), end.getUTCDate()));
    periods.set(userId, { planId: plan.id, startsAt: now.toISOString(), endsAt: end.toISOString() });
  }
  return added ? plan.credits : 0;
}
