"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BILLING_COPY, formatPlanDate, useCheckoutReturn } from "@/lib/payments/client";

export default function CheckoutReturn({ checkoutId, gatewayStatus }: { checkoutId: string | null; gatewayStatus: string | null }) {
  const { state, outcome, slow, retry } = useCheckoutReturn(checkoutId, gatewayStatus);
  // Show the real balance: test-mode payments on a shared database add no credits.
  const [balance, setBalance] = useState<number | null>(null);
  useEffect(() => {
    if (state !== "paid") return;
    let current = true;
    fetch("/api/credits", { cache: "no-store" })
      .then(response => (response.ok ? response.json() : null))
      .then((body: { balance?: unknown } | null) => {
        if (current && typeof body?.balance === "number") setBalance(body.balance);
      })
      .catch(() => {});
    return () => { current = false; };
  }, [state]);
  const plan = outcome?.planName ?? "new";
  const heading =
    state === "paid" ? BILLING_COPY.paid(plan)
    : state === "inactive" ? BILLING_COPY.inactive
    : state === "processing" ? BILLING_COPY.processing
    : state === "failed" ? BILLING_COPY.failed
    : state === "open" ? BILLING_COPY.open
    : state === "signed_out" ? BILLING_COPY.signedOut
    : state === "missing" ? BILLING_COPY.missing
    : state === "error" ? BILLING_COPY.error
    : BILLING_COPY.checking;
  return (
    <section aria-live="polite">
      <h1>{heading}</h1>
      {state === "paid" && outcome?.period && (
        <p>
          {balance !== null && <>Your balance is {balance.toLocaleString("en-US")} credits. </>}
          Your paid period ends on {formatPlanDate(outcome.period.endsAt)}.
        </p>
      )}
      {state === "processing" && <p>{slow ? BILLING_COPY.slow : BILLING_COPY.processingDetail}</p>}
      {state === "open" && !slow && <p>{BILLING_COPY.checking}</p>}
      <div className="actions">
        {state === "paid" && <Link href="/" className="button">Start creating</Link>}
        {(state === "failed" || (state === "open" && slow)) && <Link href="/?plans=1" className="button">Choose a plan</Link>}
        {state === "signed_out" && <Link href="/login" className="button">Sign in</Link>}
        {(slow || state === "error") && <button type="button" className="secondary" onClick={retry}>Check again</button>}
        {state !== "paid" && <Link href="/" className="button secondary">Back to VidLash</Link>}
      </div>
    </section>
  );
}
