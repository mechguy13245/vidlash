import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Gift, Info, RotateCcw } from "lucide-react";
import { PurchaseButton, PurchaseOptions } from "@/components/billing/purchase";
import { PricingCard } from "@/components/ui/pricing-card";
import { PricingSection } from "@/components/ui/pricing-section";
import Brand from "@/components/brand";
import css from "@/components/marketing/marketing.module.css";
import { CHECKOUT_NOTE, PLAN_COUNT_NOTE, REFUND_NOTE } from "@/components/marketing/pricing-copy";
import SiteFooter from "@/components/marketing/site-footer";
import {
  DEFAULT_PLANS, EXPORT_COST, IDEA_COST, STARTING_CREDITS, STYLE_COST, TEXT_EXPORT_COST, formatCreditUSD, fullVideoCredits,
} from "@/lib/billing/pricing";
import { publicOrigin } from "@/lib/public-origin";

// Every number comes from lib/billing/pricing.ts, the same source as the plans dialog.
const perVideo = fullVideoCredits();
const lowest = Math.min(...DEFAULT_PLANS.map((plan) => plan.priceUsd));

// No openGraph here: it would replace the layout's and drop the share image.
export const metadata: Metadata = {
  title: "Pricing",
  description: `Make a video for ${IDEA_COST} credits (${formatCreditUSD(IDEA_COST)}) and download the MP4 for ${EXPORT_COST} more on a paid plan. Plans from $${lowest} a month. Failed ideas are refunded.`,
  alternates: { canonical: publicOrigin + "/pricing" },
};

const costs = [
  { action: "New video or new version", detail: "Playback is included.", credits: IDEA_COST },
  { action: "Caption style change", detail: "Keeps the narration and timing.", credits: STYLE_COST },
  { action: "MP4 download", detail: "Requires a paid plan.", credits: EXPORT_COST },
  { action: "Transcript or caption file", detail: "Each file. Requires a paid plan.", credits: TEXT_EXPORT_COST },
];

export default function Pricing() {
  return (
    <div className={css.layout}>
      <header className={css.header}>
        <div className={css.nav}>
          <Link href="/" aria-label="VidLash home"><Brand /></Link>
          <nav aria-label="Site">
            <Link href="/">New video</Link>
            <Link href="/#videos">My videos</Link>
          </nav>
        </div>
      </header>
      <main className={css.main}>
        <h1>Pricing</h1>
        <p className={css.lede}>
          VidLash uses credits. Making a video costs {IDEA_COST} credits ({formatCreditUSD(IDEA_COST)}), and
          downloading it as an MP4 costs {EXPORT_COST} more on a paid plan.
        </p>

        <section aria-labelledby="costs-title">
          <h2 id="costs-title">What a video costs</h2>
          <table className={css.costs}>
            <thead>
              <tr><th scope="col">Action</th><th scope="col">Credits</th><th scope="col">USD</th></tr>
            </thead>
            <tbody>
              {costs.map(({ action, detail, credits }) => (
                <tr key={action}>
                  <th scope="row">{action}<small>{detail}</small></th>
                  <td>{credits}</td>
                  <td>{formatCreditUSD(credits)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">One new video with one MP4</th>
                <td>{perVideo}</td>
                <td>{formatCreditUSD(perVideo)}</td>
              </tr>
            </tfoot>
          </table>
        </section>

        <section aria-labelledby="plans-title">
          <h2 id="plans-title">Monthly plans</h2>
          <PurchaseOptions>
          <PricingSection>
            {DEFAULT_PLANS.map((plan) => (
              <PricingCard
                key={plan.id}
                name={plan.name}
                price={`$${plan.priceUsd}`}
                period="USD / month"
                badge={plan.name === "Business" ? "Recommended" : undefined}
                features={[
                  `${plan.credits.toLocaleString("en-US")} credits per month`,
                  `Up to ${Math.floor(plan.credits / perVideo)} new videos with one MP4 each`,
                ]}
                action={
                  <PurchaseButton className={plan.name === "Business" ? css.primary : `${css.primary} ${css.secondaryPlan}`} offer={plan.name.toLowerCase()} label={`Get started with ${plan.name}`}>
                    Get started <ArrowRight size={16} aria-hidden="true" />
                  </PurchaseButton>
                }
              />
            ))}
          </PricingSection>
          </PurchaseOptions>
          <p className={css.note}>{PLAN_COUNT_NOTE}</p>
        </section>

        <section aria-labelledby="terms-title">
          <h2 id="terms-title">Good to know</h2>
          <ul className={css.facts}>
            <li>
              <RotateCcw size={17} aria-hidden="true" />
              <span><strong>{REFUND_NOTE}</strong> If VidLash can’t finish a video, the credits it used go back to your balance.</span>
            </li>
            <li>
              <Gift size={17} aria-hidden="true" />
              <span><strong>New accounts get {STARTING_CREDITS} credits for one preview.</strong> Watching the examples is free.</span>
            </li>
            <li>
              <Info size={17} aria-hidden="true" />
              <span><strong>{CHECKOUT_NOTE}</strong></span>
            </li>
          </ul>
        </section>

        <Link href="/" className={css.primary}>Make a video <ArrowRight size={17} aria-hidden="true" /></Link>
      </main>
      <SiteFooter current="pricing" />
    </div>
  );
}
