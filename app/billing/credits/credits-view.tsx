import Link from "next/link";
import { BillingPage } from "@/components/billing/billing-page";
import { MonthlyOffers } from "@/components/billing/offers";
import { CreditPicker } from "@/components/billing/credit-picker";
import type { UserSnapshot } from "@/lib/account-snapshot";
import css from "@/components/billing/billing.module.css";

export function CreditsView({ account }: { account: UserSnapshot }) {
  const user = account && typeof account === "object" ? account : null;
  return (
    <BillingPage title={user && !user.paid ? "Choose a plan" : "Buy more credits"} credits>
      {user?.paid ? <CreditPicker account={user} /> : account === "unavailable" || account === null ? <>
        <p role="status">Couldn’t load your plan. Refresh to try again.</p>
        <a className={`${css.choose} ${css.primary}`} href="/billing/credits">Try again</a>
      </> : user ? <>
        <p>Credit packs require an active subscription.</p>
        <MonthlyOffers />
      </> : <>
        <p>Sign in to see your credit options.</p>
        <Link className={`${css.choose} ${css.primary}`} href="/login">Sign in</Link>
      </>}
    </BillingPage>
  );
}
