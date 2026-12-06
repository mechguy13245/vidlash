import { COST, USD_PER_CREDIT, fullVideoCredits } from "@/lib/billing/pricing";
import { json } from "@/lib/server/http";
import { store } from "@/lib/server/store";

/** Public: credit packs and what things cost in credits. */
export async function GET() {
  const plans = await store.listPlans();
  const perVideo = fullVideoCredits(6);
  return json(
    {
      usdPerCredit: USD_PER_CREDIT,
      costs: { ...COST, video60s: perVideo },
      checkoutAvailable: false,
      plans: plans.map((p) => ({
        ...p,
        centsPerCredit: Math.round((p.priceUsd / p.credits) * 1000) / 10,
        videos60s: Math.floor(p.credits / perVideo),
      })),
    },
    200,
  );
}
