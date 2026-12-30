import "server-only";
import { createHash } from "node:crypto";

import type { UserSnapshot } from "@/lib/account-snapshot";
import { billing } from "@/lib/billing/payments";
import { createClient } from "@/lib/supabase/server";
import { getBalance } from "./credits";
import { store, usingMemoryStore } from "./store";
import { billingSandbox, subscription } from "./subscriptions";
import { existingLibraryId, libraryId } from "./visitor";

export async function loadUserAccount(id: string, email: string | null): Promise<UserSnapshot> {
  if (process.env.VIDLASH_OFFLINE !== "1" && usingMemoryStore()) return "unavailable";

  const [credits, period] = await Promise.all([
    (async () => {
      const balance = await getBalance(id);
      const history = await store.ledger(id, 20);
      return { balance, ledger: history.map(({ id, reason, delta }) => ({ id, reason, delta })) };
    })(),
    subscription(id),
  ]);
  const creditPackIds = period
    ? await billing().then(service => service.configuredCreditPackIds, () => [])
    : [];
  const draftOwner = createHash("sha256").update("vidlash:drafts:" + id).digest("hex");
  return { draftOwner, email, ...credits, paid: Boolean(period), period, sandbox: billingSandbox(), creditPackIds };
}

/** On a fresh offline page the route handler establishes a local visitor cookie. */
export async function readUserAccount({ allowOfflineCookie = false } = {}): Promise<UserSnapshot> {
  try {
    if (process.env.VIDLASH_OFFLINE === "1") {
      const owner = allowOfflineCookie ? await libraryId() : await existingLibraryId();
      return owner ? await loadUserAccount(owner, null) : null;
    }

    const { data, error } = await (await createClient()).auth.getClaims();
    if (error && error.name !== "AuthSessionMissingError") return "unavailable";
    const claims = data?.claims;
    if (!claims?.sub) return "guest";
    return await loadUserAccount(claims.sub, typeof claims.email === "string" ? claims.email : null);
  } catch {
    return "unavailable";
  }
}
