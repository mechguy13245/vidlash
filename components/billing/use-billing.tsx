"use client";

import type { UserSnapshot } from "@/lib/account-snapshot";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown, Coins, X } from "lucide-react";
import { REFUND_NOTE } from "@/components/marketing/pricing-copy";
import { DEFAULT_PLANS, IDEA_COST, EXPORT_COST, STYLE_COST, TEXT_EXPORT_COST, STARTING_CREDITS, exportCost, formatCreditUSD, fullVideoCredits, type ExportFile } from "@/lib/billing/pricing";
import { PricingCard } from "@/components/ui/pricing-card";
import { PricingSection } from "@/components/ui/pricing-section";
import { PricingTab } from "@/components/ui/pricing-tab";
import { CreditPackCards } from "@/lib/payments/credit-pack-cards";
import { formatPlanDate, openBillingPortal, useBillingStatus } from "@/lib/payments/client";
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

const creditCosts = [
  { label: "New video or version", credits: IDEA_COST },
  { label: "Caption style change", credits: STYLE_COST },
  { label: "MP4 export", credits: EXPORT_COST },
  { label: "Transcript or caption export", credits: TEXT_EXPORT_COST },
];

async function message(response: Response, fallback: string) {
  try {
    const data = await response.json();
    if (typeof data.error === "string") return data.error;
  } catch {}
  return fallback;
}

export function useBilling({ initialUser = null, notifyLowBalance = false }: {
  initialUser?: UserSnapshot;
  notifyLowBalance?: boolean;
} = {}) {
  const [state, setState] = useState<UserSnapshot>(initialUser);
  const [problem, setProblem] = useState("");
  const [visible, setVisible] = useState(false);
  const [creditPrompt, setCreditPrompt] = useState(false);
  const notified = useRef(false);
  const [exporting, setExporting] = useState(false);
  const [activating, setActivating] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const { status: billing, refresh: refreshBilling } = useBillingStatus(false);
  const requestedBilling = useRef(false);
  const locked = useRef(false);
  const pendingKeys = useRef(new Map<string, string>());
  const sequence = useRef(0);
  const lastRefresh = useRef(0);
  const account = state && typeof state === "object" ? state : null;
  const refresh = useCallback(async () => {
    const current = ++sequence.current;
    lastRefresh.current = Date.now();
    try {
      const response = await fetch("/api/user", { cache: "no-store" });
      if (!response.ok) throw new Error("User snapshot unavailable");
      const { account } = await response.json();
      if (sequence.current === current) setState(account ?? "guest");
    } catch {
      if (sequence.current === current) setState(previous => previous ?? "unavailable");
    }
  }, []);
  useEffect(() => {
    if (initialUser !== null && lastRefresh.current === 0) lastRefresh.current = Date.now();
    const timer = initialUser === null ? window.setTimeout(() => void refresh(), 0) : null;
    const focus = () => {
      if (Date.now() - lastRefresh.current >= 60_000) void refresh();
    };
    window.addEventListener("focus", focus);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      window.removeEventListener("focus", focus);
    };
  }, [initialUser, refresh]);
  const openPlans = useCallback(() => {
    setProblem("");
    setVisible(true);
    // Provider reconciliation and management can load separately from the visible balance and plan.
    if (!requestedBilling.current && billing === null) {
      requestedBilling.current = true;
      void refreshBilling().finally(() => { requestedBilling.current = false; });
    }
  }, [billing, refreshBilling]);

  const openCreditPrompt = useCallback(() => {
    notified.current = true;
    setCreditPrompt(true);
  }, []);

  const lowBalance = !!account?.paid && account.balance < IDEA_COST;
  useEffect(() => {
    if (!notifyLowBalance || !lowBalance) return;
    const timer = window.setTimeout(() => {
      if (!notified.current && !document.querySelector("dialog:modal")) openCreditPrompt();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [notifyLowBalance, lowBalance, openCreditPrompt]);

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
      openCreditPrompt();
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
        if (response.status === 402) {
          await refresh();
          openCreditPrompt();
          return;
        }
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

  const period = account?.period ?? billing?.current;
  const current = DEFAULT_PLANS.find(plan => plan.id === period?.planId);
  const plansPanel = visible ? (
    <dialog className={css.dialog} aria-labelledby="billing-title"
      ref={node => { if (node && !node.open) node.showModal(); }}
      onClose={() => setVisible(false)}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className={css.sheet}>
        <header className={css.heading}>
          <h2 id="billing-title">Plans and credits</h2>
          <form method="dialog">
            <button aria-label="Close plans" type="submit"><X size={20} aria-hidden="true" /></button>
          </form>
        </header>
        {problem && <p className={css.alert} role="alert">{problem}</p>}
        {state === null && <p role="status">Checking your balance…</p>}
        {state === "unavailable" && <p role="alert">Balance unavailable. <button type="button" onClick={refresh}>Retry</button></p>}
        {state === "guest" && <p><a href="/login">Sign in</a> to start. New accounts get {STARTING_CREDITS} credits for one preview.</p>}
        {(account || billing?.canManage) && (
          <div className={css.balance} role="group" aria-label="Credit balance">
            {account && <>
              <span className={css.coin}><Coins size={21} aria-hidden="true" /></span>
              <div>
                <strong>{account.balance.toLocaleString("en-US")} {account.sandbox ? "test " : ""}{account.balance === 1 ? "credit" : "credits"}</strong>
                <span>{current && period ? `${current.name} · Period ends ${formatPlanDate(period.endsAt)}` : "Free preview plan"}</span>
              </div>
            </>}
            {billing?.canManage && (
              <button className={css.manage} type="button" disabled={redirecting} onClick={() => void manageBilling()}>
                {redirecting ? "Opening billing…" : "Manage billing"}
              </button>
            )}
          </div>
        )}
        {billing?.subscription?.cancelAtPeriodEnd && billing.current && (
          <p className={css.note}>Your plan is cancelled and ends on {formatPlanDate(billing.current.endsAt)}.</p>
        )}
        {billing?.subscription?.status === "on_hold" && (
          <p className={css.alert}>Your last renewal payment failed. Update your card in Manage billing to keep exporting.</p>
        )}
        <PricingTab
          credits={account?.paid ? <CreditPackCards /> : undefined}
          plans={
            <section aria-labelledby="monthly-plans">
              <div className={css.planHeading}>
                <h3 id="monthly-plans">Monthly plans</h3>
                <span>Prices in USD</span>
              </div>
              <PricingSection>
                {DEFAULT_PLANS.map(plan => (
                  <PricingCard
                    key={plan.id}
                    heading="h4"
                    name={plan.name}
                    price={`$${plan.priceUsd}`}
                    period="USD / month"
                    badge={plan.name === "Business" ? "Recommended" : undefined}
                    features={[
                      `${plan.credits.toLocaleString("en-US")} credits`,
                      `Up to ${Math.floor(plan.credits / fullVideoCredits())} videos with MP4 exports`,
                    ]}
                    action={
                      <>
                        {account?.sandbox && (
                          <button className={css.testPlan} type="button" disabled={activating} onClick={() => void testMonth(plan.id)}>
                            Test {plan.name}
                          </button>
                        )}
                        {current?.id === plan.id ? <span className={css.current}>Current plan</span> : (
                          <a className={plan.name === "Business" ? `${css.choose} ${css.primary}` : css.choose} href={`/billing/start?plan=${plan.name.toLowerCase()}`}>
                            Choose {plan.name} <ArrowRight size={15} aria-hidden="true" />
                          </a>
                        )}
                      </>
                    }
                  />
                ))}
              </PricingSection>
              <p className={css.note}>{account?.sandbox
                ? "Local test only. No payment or automatic renewal."
                : "Paid plans unlock exports. Cancel anytime."}</p>
            </section>
          }
        />
        <div className={css.details}>
          <details className={css.disclosure}>
            <summary>How credits work <ChevronDown size={16} aria-hidden="true" /></summary>
            <dl className={css.costs}>
              {creditCosts.map(({ label, credits }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd><strong>{credits} {credits === 1 ? "credit" : "credits"}</strong> <span>({formatCreditUSD(credits)})</span></dd>
                </div>
              ))}
            </dl>
            <p className={css.note}>Playback is included. {REFUND_NOTE} Unused credits carry over.</p>
          </details>
          {account?.ledger?.length ? <details className={css.disclosure}>
            <summary>Recent activity <ChevronDown size={16} aria-hidden="true" /></summary>
            <ul className={css.activity}>{account.ledger.map(row => <li key={row.id}><span>{row.reason}</span><strong>{row.delta > 0 ? "+" : ""}{row.delta}</strong></li>)}</ul>
          </details> : null}
        </div>
      </div>
    </dialog>
  ) : null;
  const title = account?.paid ? "You’re running low on credits" :
    account ? "Choose a subscription" : state === "guest" ? "Sign in to continue" : "Check your credit balance";
  const prompt = creditPrompt ? (
    <dialog className={`${css.dialog} ${css.creditPrompt}`} aria-labelledby="credit-prompt-title"
      ref={node => { if (node && !node.open) node.showModal(); }}
      onClose={() => setCreditPrompt(false)}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className={css.sheet}>
        <header className={css.heading}>
          <h2 id="credit-prompt-title">{title}</h2>
          <form method="dialog">
            <button aria-label="Close credit prompt" type="submit"><X size={20} aria-hidden="true" /></button>
          </form>
        </header>
        {account ? <>
          <p>{account.paid
            ? `You have ${account.balance.toLocaleString("en-US")} ${account.balance === 1 ? "credit" : "credits"} left. Buy more to keep creating.`
            : "Subscribe to get monthly credits, export videos, and buy extra credits when you need them."}</p>
          <a className={`${css.choose} ${css.primary}`} href={account.paid ? "/billing/credits" : "/billing"}>
            {account.paid ? "Buy more credits" : "View subscriptions"}
          </a>
        </> : state === "guest" ? <a className={`${css.choose} ${css.primary}`} href="/login">Sign in</a>
          : state === "unavailable" ? <p role="status">Balance unavailable. <button type="button" onClick={refresh}>Retry</button></p>
          : <p role="status">Checking your balance…</p>}
      </div>
    </dialog>
  ) : null;
  return {
    email: account?.email ?? null, planName: DEFAULT_PLANS.find(plan => plan.id === account?.period?.planId)?.name, balance: account?.balance ?? null, signedIn: !!account, paid: !!account?.paid,
    loading: state === null, sandbox: !!account?.sandbox, refresh, openPlans, openCreditPrompt, exportFile, exporting, panel: <>{plansPanel}{prompt}</>,
  };
}
