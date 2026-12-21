"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { PLAN_COUNT_NOTE, REFUND_NOTE } from "@/components/marketing/pricing-copy";
import { DEFAULT_PLANS, IDEA_COST, EXPORT_COST, STYLE_COST, TEXT_EXPORT_COST, STARTING_CREDITS, exportCost, formatCreditUSD, fullVideoCredits, type ExportFile } from "@/lib/billing/pricing";
import { BILLING_COPY, formatPlanDate, openBillingPortal, startCheckout, useBillingStatus } from "@/lib/payments/client";
import css from "./billing.module.css";

// Lets a control outside the component that owns billing (the composer's
// "How credits work") open the same dialog. The newest mounted owner answers.
const planOpeners: (() => void)[] = [];

/** Opens the plans dialog. Returns false when no billing owner is mounted. */
export function showPlans() {
  const open = planOpeners.at(-1);
  open?.();
  return !!open;
}

type Account = {
  balance: number;
  paid: boolean;
  period?: { planId: string; endsAt: string };
  ledger?: { id: string; reason: string; delta: number }[];
  sandbox: boolean;
};
type State = Account | "guest" | "unavailable" | null;

async function message(response: Response, fallback: string) {
  try {
    const data = await response.json();
    if (typeof data.error === "string") return data.error;
  } catch {}
  return fallback;
}

export function useBilling() {
  const [state, setState] = useState<State>(null);
  const [problem, setProblem] = useState("");
  const [visible, setVisible] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [activating, setActivating] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const { status: billing, refresh: refreshBilling } = useBillingStatus(visible);
  const locked = useRef(false);
  const pendingKeys = useRef(new Map<string, string>());
  const sequence = useRef(0);
  const account = state && typeof state === "object" ? state : null;
  const refresh = useCallback(async () => {
    const current = ++sequence.current;
    try {
      const response = await fetch("/api/credits", { cache: "no-store" });
      const info = response.ok ? await response.json() : null;
      if (sequence.current !== current) return;
      setState(response.status === 401 ? "guest" : Number.isInteger(info?.balance) ? info : "unavailable");
    } catch {
      if (sequence.current === current) setState("unavailable");
    }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 0);
    const focus = () => void refresh();
    window.addEventListener("focus", focus);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", focus);
    };
  }, [refresh]);
  const openPlans = useCallback(() => {
    setProblem("");
    setVisible(true);
    void refresh();
    void refreshBilling();
  }, [refresh, refreshBilling]);

  // Leaves VidLash for the hosted checkout. The return page turns the plan on.
  async function subscribe(planId: string) {
    if (locked.current) return;
    locked.current = true;
    setRedirecting(true);
    setProblem("");
    const failure = await startCheckout(planId);
    if (failure) {
      setProblem(failure.message);
      setRedirecting(false);
      locked.current = false;
      void refreshBilling();
    }
  }

  async function manageBilling() {
    if (locked.current) return;
    locked.current = true;
    setRedirecting(true);
    const failure = await openBillingPortal();
    if (failure) {
      setProblem(failure.message);
      setRedirecting(false);
      locked.current = false;
    }
  }

  useEffect(() => {
    planOpeners.push(openPlans);
    return () => {
      const index = planOpeners.lastIndexOf(openPlans);
      if (index >= 0) planOpeners.splice(index, 1);
    };
  }, [openPlans]);

  async function testMonth(planId: string) {
    if (locked.current || !account?.sandbox) return;
    locked.current = true;
    setActivating(true);
    setProblem("");
    try {
      const response = await fetch("/api/credits/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ planId, simulate: true }),
      });
      if (!response.ok) setProblem(await message(response, "Test plan unavailable."));
      else setVisible(false);
    } catch {
      setProblem("Check your connection and balance before retrying.");
    } finally {
      await refresh();
      setActivating(false);
      locked.current = false;
    }
  }

  async function exportFile(id: string, file: ExportFile, title: string, seconds?: number) {
    if (locked.current) return;
    if (!account?.paid || account.balance < exportCost(file)) {
      openPlans();
      return;
    }
    setProblem("");
    setExporting(true);
    locked.current = true;
    const fallback = "Check your downloads and balance before retrying.";
    // Preserve an ambiguous request across retries and reloads. A confirmed
    // export has a fresh key on the next deliberate click.
    const slot = "vidlash-export:" + id + ":" + file;
    let key = pendingKeys.current.get(slot) ?? crypto.randomUUID();
    try {
      key = sessionStorage.getItem(slot) || key;
      sessionStorage.setItem(slot, key);
    } catch { /* In-memory retries are still protected. */ }
    pendingKeys.current.set(slot, key);
    const confirmed = () => {
      pendingKeys.current.delete(slot);
      try { sessionStorage.removeItem(slot); } catch { /* Storage is optional. */ }
    };
    try {
      const response = await fetch("/api/exports", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": key },
        body: JSON.stringify({ id, file }),
      });
      if (!response.ok) {
        if (response.status < 500 && response.status !== 408) confirmed();
        setProblem(await message(response, fallback));
        setVisible(true);
        return;
      }
      const blob = await response.blob();
      if (!blob.size) throw new Error("Missing file");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const slug = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 64);
      const duration = seconds && seconds > 0 ? Math.round(seconds) + "s-" : "";
      a.download = (slug || "vidlash") + "-" + duration + id.slice(0, 8) + "." + file.split(".").pop();
      document.body.append(a);
      a.click();
      confirmed();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      setProblem(fallback);
      setVisible(true);
    } finally {
      await refresh();
      setExporting(false);
      locked.current = false;
    }
  }

  const current = DEFAULT_PLANS.find(plan => plan.id === account?.period?.planId);
  const checkoutReady = !!billing?.checkoutAvailable && !account?.sandbox;
  const holdsPlan = !!billing?.current || ["active", "on_hold", "past_due", "paused"].includes(billing?.subscription?.status ?? "");
  const panel = visible ? (
    <dialog className={css.dialog} aria-labelledby="billing-title"
      ref={node => { if (node && !node.open) node.showModal(); }}
      onClose={() => setVisible(false)}
      onClick={event => { if (event.target === event.currentTarget) setVisible(false); }}>
      <div className={css.sheet}>
        <header className={css.heading}>
          <h2 id="billing-title">Plans and credits</h2>
          <button aria-label="Close plans" type="button" onClick={() => setVisible(false)}><X size={20} /></button>
        </header>
        {problem && <p className={css.alert} role="alert">{problem}</p>}
        {state === null && <p role="status">Checking your balance…</p>}
        {state === "unavailable" && <p role="alert">Balance unavailable. <button type="button" onClick={refresh}>Retry</button></p>}
        {state === "guest" && <p><a href="/login">Sign in</a> to start. New accounts get {STARTING_CREDITS} credits for one preview.</p>}
        {account && <p className={css.balance}>
          <strong>{account.balance.toLocaleString("en-US")} {account.sandbox ? "test " : ""}credits</strong>
          {current && account.period ? <> · {current.name} until {new Date(account.period.endsAt).toLocaleDateString("en-US")}</> : " · Free preview plan"}
        </p>}
        <p>Starting an idea or a new version costs {IDEA_COST} credits ({formatCreditUSD(IDEA_COST)}). Changing only the caption style costs {STYLE_COST} credits ({formatCreditUSD(STYLE_COST)}). Playback is included. {REFUND_NOTE}</p>
        <p>Exports require a paid plan. Each MP4 costs {EXPORT_COST} credits ({formatCreditUSD(EXPORT_COST)}). Each transcript or caption file costs {TEXT_EXPORT_COST} credit ({formatCreditUSD(TEXT_EXPORT_COST)}).</p>
        <div className={css.plans}>
          {DEFAULT_PLANS.map(plan => (
            <section className={css.plan} key={plan.id}>
              <h3>{plan.name}</h3>
              <p><strong>${plan.priceUsd}</strong> / month</p>
              <p>{plan.credits.toLocaleString("en-US")} credits per month</p>
              <small>Enough for {Math.floor(plan.credits / fullVideoCredits())} new videos with one MP4 each</small>
              {account?.sandbox && <button type="button" disabled={activating} onClick={() => void testMonth(plan.id)}>Test {plan.name}</button>}
              {checkoutReady && account && !holdsPlan && (
                <button type="button" disabled={redirecting} aria-label={`Subscribe to ${plan.name}`} onClick={() => void subscribe(plan.id)}>Subscribe</button>
              )}
              {checkoutReady && billing?.current?.planId === plan.id && <small>Your current plan</small>}
            </section>
          ))}
        </div>
        <p className={css.note}>{PLAN_COUNT_NOTE}</p>
        {billing?.subscription?.cancelAtPeriodEnd && billing.current && (
          <p className={css.note}>Your plan is cancelled and ends on {formatPlanDate(billing.current.endsAt)}.</p>
        )}
        {billing?.subscription?.status === "on_hold" && (
          <p className={css.alert}>Your last renewal payment failed. Update your card in Manage billing to keep exporting.</p>
        )}
        {checkoutReady && billing?.canManage && (
          <p><button type="button" disabled={redirecting} onClick={() => void manageBilling()}>Manage billing</button></p>
        )}
        <p className={css.note}>
          {account?.sandbox
            ? "Local test only. No payment or automatic renewal."
            : checkoutReady
              ? BILLING_COPY.usdOnly + (billing?.live ? "" : " " + BILLING_COPY.testMode)
              : "Checkout is not available yet. Prices are in USD."}
        </p>
        {account?.ledger?.length ? <details className={css.history}>
          <summary>Recent activity</summary>
          <ul>{account.ledger.map(row => <li key={row.id}><span>{row.reason}</span><strong>{row.delta > 0 ? "+" : ""}{row.delta}</strong></li>)}</ul>
        </details> : null}
      </div>
    </dialog>
  ) : null;
  return {
    balance: account?.balance ?? null, signedIn: !!account, paid: !!account?.paid,
    loading: state === null, sandbox: !!account?.sandbox, refresh, openPlans, exportFile, exporting, panel,
  };
}
