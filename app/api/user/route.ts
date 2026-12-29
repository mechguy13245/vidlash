import { COST, DEFAULT_PLANS, USD_PER_CREDIT } from "@/lib/billing/pricing";
import { CREDIT_PACKS } from "@/lib/payments/catalog";
import { readUserAccount } from "@/lib/server/account-snapshot";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const account = await readUserAccount({ allowOfflineCookie: true });
  const unavailable = account === "unavailable";
  return Response.json(
    unavailable ? { error: "Couldn’t load your account." } : {
      account: account === "guest" ? null : account,
      catalog: { plans: DEFAULT_PLANS, creditPacks: CREDIT_PACKS, costs: COST, usdPerCredit: USD_PER_CREDIT },
    },
    { status: unavailable ? 503 : 200, headers: { "Cache-Control": "private, no-store" } },
  );
}
