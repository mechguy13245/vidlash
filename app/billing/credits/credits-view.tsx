"use client";

import Link from "next/link";
import { BILLING_COPY, useBillingStatus } from "@/lib/payments/client";
import { CreditPackCards } from "@/lib/payments/credit-pack-cards";
import styles from "@/lib/payments/plan-review.module.css";

export function CreditsView() {
  const { status, failed, refresh } = useBillingStatus();

  return (
    <main className={styles.review}>
      <Link href="/" className={styles.brand}>VidLash</Link>
      {status?.signedIn && status.current ? (
        <>
          {typeof status.creditBalance === "number" && <p>{status.creditBalance.toLocaleString("en-US")} credits available</p>}
          <CreditPackCards />
        </>
      ) : (
        <section className={styles.card}>
          <h1>Buy credits</h1>
          {failed ? <>
            <p role="status">{BILLING_COPY.error}</p>
            <button type="button" onClick={() => void refresh()}>Check again</button>
          </> : !status ? <p role="status">Checking your subscription…</p>
            : status.signedIn ? <>
              <p>Credit packs require an active subscription.</p>
              <Link className={styles.action} href="/billing">View subscriptions</Link>
            </> : <>
              <p>Sign in to check your subscription and buy credits.</p>
              <Link className={styles.action} href="/login">Sign in</Link>
            </>}
        </section>
      )}
      <footer><Link href="/">Back to workspace</Link><Link href="/billing">Manage plan</Link></footer>
    </main>
  );
}
