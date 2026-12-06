import { z } from "zod";
import { getOwnerId } from "@/lib/server/auth";
import { fail, json, parseBody } from "@/lib/server/http";
import { store } from "@/lib/server/store";

const Body = z.object({ planId: z.string().min(1).max(40) });

/**
 * Starts buying a credit pack. Not live yet: the crypto payment provider is
 * still to be chosen. When it is, this creates a `credit_purchases` row
 * (pending), opens the provider's invoice, and a webhook marks it paid and
 * adds a "purchase" ledger row keyed `purchase:<id>`.
 */
export async function POST(request: Request) {
  const userId = await getOwnerId();
  if (!userId) return fail(401, "Sign in to buy credits.");
  const body = await parseBody(request, Body);
  if (body.error) return body.error;
  const plan = await store.getPlan(body.data.planId);
  if (!plan) return fail(404, "That plan doesn't exist.");
  return json({ error: "Checkout is coming soon.", code: "checkout_unavailable", plan }, 501);
}
