"use client";

import success from "./payment-success.module.css";
import { DEFAULT_PLANS } from "@/lib/billing/pricing";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BILLING_COPY,
  formatPlanDate,
  useCheckoutReturn,
} from "@/lib/payments/client";

export default function CheckoutReturn({
  checkoutId,
  gatewayStatus,
}: {
  checkoutId: string | null;
  gatewayStatus: string | null;
}) {
  const { state, outcome, slow, retry } = useCheckoutReturn(
    checkoutId,
    gatewayStatus,
  );
  // Show the real balance: test-mode payments on a shared database add no credits.
  const [balance, setBalance] = useState<number | null>(null);
  useEffect(() => {
    if (state !== "paid") return;
    let current = true;
    fetch("/api/user", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { account?: { balance?: unknown } } | null) => {
        if (current && typeof body?.account?.balance === "number")
          setBalance(body.account.balance);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [state]);
  const plan = outcome?.planName ?? "new";
  if (state === "paid" && (outcome?.period || outcome?.credits)) {
    const credits = DEFAULT_PLANS.find(
      (item) => item.id === outcome.planId,
    )?.credits;
    return (
      <section aria-live="polite" className={success.receipt}>
        <svg className={success.art} viewBox="0 0 540 190" aria-hidden="true">
          <defs>
            <pattern
              id="perforation"
              width="19"
              height="12"
              patternUnits="userSpaceOnUse"
            >
              <rect x="3" y="2" rx="2" width="11" height="7" fill="#fff5e0" />
            </pattern>
            <pattern
              id="screen"
              width="5"
              height="5"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="2" cy="2" r="0.85" fill="#b13135" opacity=".25" />
            </pattern>
          </defs>
          <path fill="url(#screen)" d="M0 0H540V190H0z" />
          <g className={success.strip}>
            <rect x="-110" y="42" width="760" height="110" fill="#241913" />
            <path
              fill="url(#perforation)"
              d="M-110 47H650V59H-110zM-110 132H650V144H-110z"
            />
            {[-2, -1, 0, 1, 2].map((i) => (
              <g key={i} transform={`translate(${i * 144} 0)`}>
                <rect
                  x="203"
                  y="63"
                  width="134"
                  height="65"
                  rx="4"
                  fill={i % 2 ? "#f4a691" : "#fff1d3"}
                />
                <circle cx="270" cy="95" r="23" fill="#c8203a" />
                <path fill="#fff5de" d="M264 82l19 13-19 13z" />
              </g>
            ))}
          </g>
          <g className={success.burst} fill="#c8203a">
            {Array.from({ length: 28 }, (_, i) => (
              <path
                key={i}
                transform={`rotate(${(i * 360) / 28} 270 95)`}
                d="M270 4l10 47h-20z"
              />
            ))}
            <circle cx="270" cy="95" r="65" />
            <circle
              cx="270"
              cy="95"
              r="52"
              stroke="#fff1d3"
              strokeWidth="2"
              fill="none"
            />
            <path
              className={success.tick}
              pathLength="1"
              d="M245 95l17 17 34-37"
              fill="none"
              stroke="#fff1d3"
              strokeWidth="10"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </svg>
        <div className={success.content}>
          <span className={success.label}>
            {outcome.live ? "Payment confirmed" : "Test payment confirmed"}
          </span>
          <h1>{outcome.credits ? `+${outcome.credits.toLocaleString("en-US")} credits added` : BILLING_COPY.paid(plan)}</h1>
          {outcome.live && credits && (
            <div className={success.credits}>
              +{credits.toLocaleString("en-US")} credits
            </div>
          )}
          <p>
            {balance === null
              ? "Your video workspace is ready."
              : `Your balance is ${balance.toLocaleString("en-US")} credits.`}
          </p>
          {outcome.period && (<div className={success.period}>
            <span>Paid through</span>
            <strong>{formatPlanDate(outcome.period.endsAt)}</strong>
          </div>)}
          <Link className={success.action} href="/" prefetch={false}>
            Start creating <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>
    );
  }
  const heading =
    state === "review"
      ? "Your credit purchase needs review"
      : state === "paid"
      ? BILLING_COPY.paid(plan)
      : state === "inactive"
        ? BILLING_COPY.inactive
        : state === "processing"
          ? BILLING_COPY.processing
          : state === "failed"
            ? BILLING_COPY.failed
            : state === "open"
              ? BILLING_COPY.open
              : state === "signed_out"
                ? BILLING_COPY.signedOut
                : state === "missing"
                  ? BILLING_COPY.missing
                  : state === "error"
                    ? BILLING_COPY.error
                    : BILLING_COPY.checking;
  return (
    <section aria-live="polite">
      <h1>{heading}</h1>
      {state === "processing" && (
        <p>{slow ? BILLING_COPY.slow : BILLING_COPY.processingDetail}</p>
      )}
      {state === "review" && <p>We couldn’t verify this payment. Contact support before trying another purchase.</p>}
      {state === "open" && !slow && <p>{BILLING_COPY.checking}</p>}
      <div className="actions">
        {state === "paid" && (
          <Link href="/" className="button">
            Start creating
          </Link>
        )}
        {(state === "failed" || (state === "open" && slow)) && (
          <Link href="/pricing" className="button">
            Choose a plan
          </Link>
        )}
        {state === "signed_out" && (
          <Link href="/login" className="button">
            Sign in
          </Link>
        )}
        {state === "review" && <a className="button" href="mailto:team@helion.agency">Contact billing support</a>}
        {(slow || state === "error" || state === "review") && (
          <button type="button" className="secondary" onClick={retry}>
            Check again
          </button>
        )}
        {state !== "paid" && (
          <Link href="/" className="button secondary">
            Back to VidLash
          </Link>
        )}
      </div>
    </section>
  );
}
