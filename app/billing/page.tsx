import { DEFAULT_PLANS } from "../../lib/billing/pricing";
import { PlanReview } from "../../lib/payments/plan-review";
export const metadata = {
  title: "Billing · VidLash",
  robots: { index: false, follow: false },
};
export default async function Billing({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const selected = (await searchParams).plan ?? "";
  const plan = DEFAULT_PLANS.find((p) => p.name.toLowerCase() === selected);
  return (
    <PlanReview
      app="VidLash"
      selected={selected}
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
