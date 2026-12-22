import { DEFAULT_PLANS } from "../../lib/billing/pricing";
import { PlanReview } from "../../lib/payments/plan-review";
export async function BillingView({
  searchParams,
  autoCheckout = false,
}: {
  autoCheckout?: boolean;
  searchParams: Promise<{ plan?: string }>;
}) {
  const selected = (await searchParams).plan ?? "";
  const plan = DEFAULT_PLANS.find((p) => p.name.toLowerCase() === selected);
  return (
    <PlanReview
      app="VidLash"
      selected={typeof selected === "string" ? selected : ""}
      autoCheckout={autoCheckout}
      site="https://www.vidlash.si"
      login="/login"
      summary={
        plan
          ? plan.credits.toLocaleString("en-US") +
            " credits per month. Clean MP4 exports require an active plan and enough credits."
          : "Create videos with monthly credits and export MP4s during your paid period."
      }
    />
  );
}
