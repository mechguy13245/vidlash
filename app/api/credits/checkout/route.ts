import { z } from "zod";
import { DEFAULT_PLANS } from "@/lib/billing/pricing";
import { getOwnerId } from "@/lib/server/auth";
import { getBalance } from "@/lib/server/credits";
import { fail, json, parseBody } from "@/lib/server/http";
import { billingSandbox, simulatePeriod } from "@/lib/server/subscriptions";

const Body = z.object({ planId: z.string().min(1).max(40), simulate: z.boolean().optional() }).strict();

export async function POST(request: Request) {
  const userId = await getOwnerId();
  if (!userId) return fail(401, "Sign in to choose a plan.");
  const body = await parseBody(request, Body);
  if (body.error) return body.error;
  const plan = DEFAULT_PLANS.find(p => p.id === body.data.planId);
  if (!plan) return fail(400, "Choose an available monthly plan.");
  if (!billingSandbox() || !body.data.simulate) {
    return json({ error: "Checkout is not available yet. No payment was taken.", code: "checkout_unavailable" }, 501);
  }
  const key = z.string().uuid().safeParse(request.headers.get("Idempotency-Key"));
  if (!key.success) return fail(400, "A request ID is required.");
  const added = await simulatePeriod(userId, plan, key.data);
  return json({ test: true, added, balance: await getBalance(userId) });
}
