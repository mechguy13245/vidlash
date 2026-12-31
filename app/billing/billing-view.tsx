"use client";

import { useState } from "react";
import { useReconciledAccount } from "@/components/billing/use-reconciled-account";
import { BillingPage } from "@/components/billing/billing-page";
import { CreditOffers, MonthlyOffers } from "@/components/billing/offers";
import type { UserSnapshot } from "@/lib/account-snapshot";
import { DEFAULT_PLANS } from "@/lib/billing/pricing";
import { formatPlanDate, openBillingPortal, useBillingStatus } from "@/lib/payments/client";
import css from "@/components/billing/billing.module.css";

export function BillingView({ account, selected }: { account: UserSnapshot; selected: string }) {
  const { status, failed, refresh } = useBillingStatus(account !== "guest");
  const { account: user } = useReconciledAccount(account, status);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState("");
  const period = user?.period;
  const plan = DEFAULT_PLANS.find(item => item.id === period?.planId);

  async function manage() {
    setOpening(true);
    setError("");
    const problem = await openBillingPortal();
    if (problem) setError(problem.message);
    setOpening(false);
  }

  return (
    <BillingPage title={plan ? "Your plan" : "Choose a plan"}>
      {plan && period ? <>
        <div className={css.summary}>
          <strong>{plan.name} plan</strong>
          {user && <span>{user.balance.toLocaleString("en-US")} {user.balance === 1 ? "credit" : "credits"} available</span>}
        </div>
        <p className={css.note}>{status?.subscription?.cancelAtPeriodEnd ? "Your plan ends" : "Current period ends"} {formatPlanDate(period.endsAt)}.</p>
      </> : <>
        <p className={css.note}>Your plan renews monthly until you cancel. Each MP4 export uses credits.</p>
        <MonthlyOffers selected={selected} />
      </>}
      {plan && <MonthlyOffers active={plan.id} selected={selected} />}
      {status?.canManage && <button className={css.manage} type="button" disabled={opening} onClick={manage}>
        {opening ? "Opening billing…" : "Manage billing"}
      </button>}
      {error && <p className={css.alert} role="alert">{error}</p>}
      {failed && <p className={css.alert} role="alert">Couldn’t load billing details. <button className={css.manage} onClick={refresh}>Retry</button></p>}
      {plan && <>
        <div className={css.planHeading}><h2>Buy more credits</h2></div>
        <CreditOffers available={status?.creditPackIds ?? user?.creditPackIds ?? []} />
      </>}
    </BillingPage>
  );
}
