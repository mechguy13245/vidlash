import { COST, DEFAULT_PLANS, STARTING_CREDITS, USD_PER_CREDIT, fullVideoCredits } from "@/lib/billing/pricing";
import { billing } from "@/lib/billing/payments";
import { json } from "@/lib/server/http";

export async function GET() {
  const checkoutAvailable = await billing().then(service => service.checkoutAvailable, () => false);
  const perVideo = fullVideoCredits();
  return json({
    usdPerCredit: USD_PER_CREDIT,
    costs: { ...COST, idea: COST.script, video60s: perVideo },
    welcomeCredits: STARTING_CREDITS,
    interval: "month",
    paidExportRequired: true,
    checkoutAvailable,
    plans: DEFAULT_PLANS.map(p => ({
      ...p, centsPerCredit: USD_PER_CREDIT * 100, videos60s: Math.floor(p.credits / perVideo),
    })),
  });
}
