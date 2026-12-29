import type { UserAccount } from "@/lib/account-snapshot";
import { DEFAULT_PLANS } from "@/lib/billing/pricing";
import { CreditOffers } from "./offers";
import css from "./billing.module.css";

export function CreditPicker({ account }: { account: UserAccount }) {
  const plan = DEFAULT_PLANS.find(item => item.id === account.period?.planId);
  return (
    <>
      <div className={css.summary}>
        <span>{plan?.name ?? "Active"} plan</span>
        <strong>{account.balance.toLocaleString("en-US")} {account.balance === 1 ? "credit" : "credits"} available</strong>
      </div>
      <CreditOffers available={account.creditPackIds ?? []} />
    </>
  );
}
