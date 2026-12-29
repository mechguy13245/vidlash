import Link from "next/link";
import Brand from "@/components/brand";
import type { UserSnapshot } from "@/lib/account-snapshot";
import { DEFAULT_PLANS } from "@/lib/billing/pricing";
import { CreditPackCards } from "@/lib/payments/credit-pack-cards";
import styles from "@/lib/payments/plan-review.module.css";

export function CreditsView({ account }: { account: UserSnapshot }) {
  const user = account && typeof account === "object" ? account : null;
  const plan = DEFAULT_PLANS.find(item => item.id === user?.period?.planId);

  return (
    <main className={styles.review}>
      <Link href="/" className={styles.brand} aria-label="VidLash home"><Brand /></Link>
      {user?.paid ? (
        <>
          <p>{plan?.name ?? "Active plan"} · {user.balance.toLocaleString("en-US")} {user.balance === 1 ? "credit" : "credits"} available</p>
          <CreditPackCards />
        </>
      ) : (
        <section className={styles.card}>
          <h1>Buy credits</h1>
          {account === "unavailable" || account === null ? <>
            <p role="status">Couldn’t load your plan. Refresh to try again.</p>
            <a className={styles.action} href="/billing/credits">Try again</a>
          </> : user ? <>
            <p>Credit packs require an active subscription.</p>
            <Link className={styles.action} href="/billing">View subscriptions</Link>
          </> : <>
            <p>Sign in to see your credit options.</p>
            <Link className={styles.action} href="/login">Sign in</Link>
          </>}
        </section>
      )}
      <footer><Link href="/">Back to workspace</Link><Link href="/billing">Manage plan</Link></footer>
    </main>
  );
}
