import { COST, DEFAULT_PLANS, STARTING_CREDITS, USD_PER_CREDIT, fullVideoCredits } from "@/lib/billing/pricing";
import { json } from "@/lib/server/http";

export function GET() {
  const perVideo = fullVideoCredits();
  return json({
    usdPerCredit: USD_PER_CREDIT,
    costs: { ...COST, idea: COST.script, video60s: perVideo },
    welcomeCredits: STARTING_CREDITS,
    interval: "month",
    paidExportRequired: true,
    checkoutAvailable: false,
    plans: DEFAULT_PLANS.map(p => ({
      ...p, centsPerCredit: USD_PER_CREDIT * 100, videos60s: Math.floor(p.credits / perVideo),
    })),
  });
}
