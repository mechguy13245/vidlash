import { LockKeyhole } from "lucide-react";
import { DEFAULT_PLANS, fullVideoCredits } from "@/lib/billing/pricing";
import { CREDIT_PACKS, formatUsd } from "@/lib/payments/catalog";
import { PurchaseButton, PurchaseOptions } from "./purchase";
import css from "./offers.module.css";

function FilmTickets({ count }: { count: number }) {
  return (
    <svg viewBox="0 0 64 56" width="64" height="56" fill="none" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <g key={index} transform={`rotate(${(index - (count - 1) / 2) * 15 - 8} 32 46) translate(0 ${(index + 1 - count) * 4})`}>
          <path d="M11 16h42a3 3 0 0 1 3 3v8a4 4 0 0 0 0 8v8a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3v-8a4 4 0 0 0 0-8v-8a3 3 0 0 1 3-3Z"
            fill={index === count - 1 ? "#ffe0ce" : index ? "#f69482" : "#cb3548"} stroke="#52232a" strokeWidth="1.7" />
          <path d="M43 17v28" stroke="#8f4345" strokeWidth="1.6" strokeDasharray="3 3" />
          <circle cx="26" cy="31" r="10" fill="#b91d36" />
          <path d="m24 26 7 5-7 5Z" fill="white" />
        </g>
      ))}
    </svg>
  );
}

export function CreditOffers({ available }: { available: readonly string[] }) {
  return (
    <section aria-label="Credit packs" className={css.offers}>
      <PurchaseOptions>
        {CREDIT_PACKS.map((pack, index) => (
          <article key={pack.id} className={css.row} aria-label={pack.name}>
            <FilmTickets count={index + 1} />
            <div className={css.info}>
              <strong>{pack.name}</strong>
              <span>Up to {Math.floor(pack.credits / fullVideoCredits())} videos with MP4 exports</span>
              {pack.displayPriceCents && (
                <span>{formatUsd(pack.displayPriceCents)} USD · Pay {formatUsd(pack.priceCents)} at checkout before tax</span>
              )}
            </div>
            {available.includes(pack.id) ? <PurchaseButton
              offer={pack.id}
              label={pack.displayPriceCents ? `Buy now, ${pack.name}` : `Buy ${pack.name} for ${formatUsd(pack.priceCents)}`}
              className={css.buy}
            >
              {pack.displayPriceCents ? "Buy now" : `Buy for ${formatUsd(pack.priceCents)}`}
            </PurchaseButton> : (
              <div className={css.info}>
                {!pack.displayPriceCents && <strong>{formatUsd(pack.priceCents)} USD</strong>}
                <span>Unavailable</span>
              </div>
            )}
          </article>
        ))}
      </PurchaseOptions>
      <p className={css.terms}><LockKeyhole size={15} aria-hidden="true" /> One-time payment in USD. Tax may apply.</p>
    </section>
  );
}

export function MonthlyOffers({ active, selected, testPlan, activating }: {
  active?: string; selected?: string; testPlan?: (id: string) => void; activating?: boolean;
}) {
  return (
    <section aria-label="Monthly plans" className={css.offers}>
      <PurchaseOptions>
        {DEFAULT_PLANS.map(plan => (
          <article key={plan.id} className={css.row} data-selected={selected === plan.name.toLowerCase()}>
            <div className={css.info}>
              <strong>{plan.name}</strong>
              <span>{plan.credits.toLocaleString("en-US")} credits per month</span>
              <span>Up to {Math.floor(plan.credits / fullVideoCredits())} videos with MP4 exports</span>
            </div>
            <div className={css.price}>${plan.priceUsd}<span>/mo</span></div>
            {active === plan.id ? <span className={css.current}>Current plan</span> : !active && (
              <PurchaseButton offer={plan.name.toLowerCase()} label={`Choose ${plan.name}`} className={css.buy}>
                Choose {plan.name}
              </PurchaseButton>
            )}
            {testPlan && <button className={css.test} type="button" disabled={activating} onClick={() => testPlan(plan.id)}>Test {plan.name}</button>}
          </article>
        ))}
      </PurchaseOptions>
      <p className={css.terms}>Monthly prices in USD. Tax may apply. Cancel anytime.</p>
    </section>
  );
}
