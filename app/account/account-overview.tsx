"use client";

import type { UserSnapshot } from "@/lib/account-snapshot";
import type { ReactNode } from "react";
import Link from "next/link";
import Brand from "@/components/brand";
import { useBilling } from "@/components/billing/use-billing";
import styles from "./account.module.css";

export default function AccountOverview({ children, initialUser }: { children: ReactNode; initialUser: UserSnapshot }) {
  const { balance, loading, sandbox, openPlans, panel } = useBilling({ initialUser });
  const unit = balance === 1 ? "credit" : "credits";

  return (
    <>
      <main className="page">
        <Link href="/" className="brand" aria-label="VidLash home">
          <Brand />
        </Link>
        <h1>Your account</h1>
        <section className={styles.credits} aria-labelledby="account-credits">
          <div>
            <h2 id="account-credits">Credit balance</h2>
            <p role="status">{balance === null
              ? loading ? "Loading balance…" : "Balance unavailable"
              : <strong>{balance.toLocaleString("en-US")} {sandbox ? "test " : ""}{unit}</strong>}
            </p>
          </div>
          <button type="button" className="secondary" onClick={openPlans} aria-haspopup="dialog">
            Plans and credits
          </button>
        </section>
        {children}
      </main>
      {panel}
    </>
  );
}
