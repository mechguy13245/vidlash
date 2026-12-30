"use client";

import { readPrivateTabDraft, writePrivateTabDraft } from "@/lib/private-draft-session";
import { useReconciledAccount } from "./use-reconciled-account";
import type { UserSnapshot } from "@/lib/account-snapshot";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, Coins, X } from "lucide-react";
import { REFUND_NOTE } from "@/components/marketing/pricing-copy";
import { DEFAULT_PLANS, IDEA_COST, EXPORT_COST, STYLE_COST, TEXT_EXPORT_COST, STARTING_CREDITS, exportCost, formatCreditUSD, type ExportFile } from "@/lib/billing/pricing";
import { CreditPicker } from "./credit-picker";
import { PricingTab } from "@/components/ui/pricing-tab";
import { CreditOffers, MonthlyOffers } from "./offers";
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
  const [problem, setProblem] = useState("");
  const [dialog, setDialog] = useState<"plans" | "credits" | "low" | null>(null);
  const openCredits = useCallback(() => setDialog("credits"), []);
  const notified = useRef(false);
  const [exporting, setExporting] = useState(false);
  const [activating, setActivating] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const { status: billing, refresh: refreshBilling } = useBillingStatus(false);
  const requestedBilling = useRef(false);
  const locked = useRef(false);
  const pendingKeys = useRef(new Map<string, string>());
  const { account, state, refresh } = useReconciledAccount(initialUser, billing);
  const openPlans = useCallback(() => {
    setProblem("");
    setDialog("plans");
    // Provider reconciliation and management can load separately from the visible balance and plan.
    if (!requestedBilling.current && billing === null) {
      requestedBilling.current = true;
      void refreshBilling().finally(() => { requestedBilling.current = false; });
    }
  }, [billing, refreshBilling]);

  // Explicit purchase actions go straight to the appropriate offers.
  // Only the automatic low-balance notice needs a warning first.
  const openPurchase = account?.paid ? openCredits : openPlans;
  const lowBalance = !!account?.paid && account.balance < IDEA_COST;
  useEffect(() => {
    if (!notifyLowBalance || !lowBalance) return;
    const timer = window.setTimeout(() => {
      if (!notified.current && !document.querySelector("dialog:modal")) {
        notified.current = true;
        setDialog("low");
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [notifyLowBalance, lowBalance]);

  async function manageBilling() {
    if (locked.current) return;
    locked.current = true;
    setRedirecting(true);
    setProblem("");
    try {
      const failure = await openBillingPortal();
      if (failure) setProblem(failure.message);
    } finally {
      // Dismissing the renewal prompt and returning from a portal both
      // leave this workspace usable, including the shared export lock.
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
      else setDialog(null);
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
      openPurchase();
      return;
    }
    setProblem("");
    setExporting(true);
    locked.current = true;
    const fallback = "Check your downloads and balance before retrying.";
    // Preserve an ambiguous request across retries and reloads. A confirmed
    // export has a fresh key on the next deliberate click.
    const slot = "vidlash-export:" + account.draftOwner + ":" + id + ":" + file;
    const key = readPrivateTabDraft(slot) || pendingKeys.current.get(slot) || crypto.randomUUID();
    writePrivateTabDraft(slot, key);
    pendingKeys.current.set(slot, key);
    const confirmed = () => {
      pendingKeys.current.delete(slot);
      writePrivateTabDraft(slot);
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
          openPurchase();
          return;
        }
        setProblem(await message(response, fallback));
        setDialog("plans");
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
      setDialog("plans");
    } finally {
      await refresh();
      setExporting(false);
      locked.current = false;
    }
  }

  const period = account?.period;
  const current = DEFAULT_PLANS.find(plan => plan.id === period?.planId);
  // A payment request can return 402 after the cached paid period expires.
  const plansPanel = dialog === "plans" || (dialog === "credits" && !account?.paid) ? (
    <dialog className={css.dialog} aria-labelledby="billing-title"
      ref={node => { if (node && !node.open) node.showModal(); }}
      onClose={() => setDialog(null)}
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
          credits={account?.paid ? <CreditOffers available={billing?.creditPackIds ?? account.creditPackIds ?? []} /> : undefined}
          plans={<MonthlyOffers active={current?.id} testPlan={account?.sandbox ? testMonth : undefined} activating={activating} />}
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
  const packs = dialog === "credits" && account?.paid ? (
    <dialog className={`${css.dialog} ${css.picker}`} aria-labelledby="credit-title"
      ref={node => { if (node && !node.open) node.showModal(); }}
      onClose={() => setDialog(null)}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className={css.sheet}>
        <header className={css.heading}>
          <h2 id="credit-title">Buy more credits</h2>
          <form method="dialog">
            <button aria-label="Close credit packs" type="submit"><X size={20} aria-hidden="true" /></button>
          </form>
        </header>
        <CreditPicker account={account} />
      </div>
    </dialog>
  ) : null;
  const prompt = dialog === "low" && account?.paid && lowBalance ? (
    <dialog className={`${css.dialog} ${css.creditPrompt}`} aria-labelledby="credit-prompt-title"
      ref={node => { if (node && !node.open) node.showModal(); }}
      onClose={() => setDialog(null)}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className={css.sheet}>
        <header className={css.heading}>
          <h2 id="credit-prompt-title">You’re running low on credits</h2>
          <form method="dialog">
            <button aria-label="Close credit prompt" type="submit"><X size={20} aria-hidden="true" /></button>
          </form>
        </header>
        <p>You have {account.balance.toLocaleString("en-US")} {account.balance === 1 ? "credit" : "credits"} left. Buy more to keep creating.</p>
        <button className={`${css.choose} ${css.primary}`} type="button" onClick={openCredits}>Buy more credits</button>
      </div>
    </dialog>
  ) : null;
  return {
    snapshot: state, email: account?.email ?? null, planName: DEFAULT_PLANS.find(plan => plan.id === account?.period?.planId)?.name, balance: account?.balance ?? null, signedIn: !!account, paid: !!account?.paid,
    loading: state === null, sandbox: !!account?.sandbox, refresh, openPlans, openPurchase, exportFile, exporting, panel: <>{plansPanel}{packs}{prompt}</>,
  };
}
