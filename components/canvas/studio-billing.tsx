"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useBilling } from "@/components/billing/use-billing";
import { EXPORT_COST, IDEA_COST, formatCreditUSD, fullVideoCredits } from "@/lib/billing/pricing";
import { hasScriptRetry } from "@/lib/canvas/api-engine";
import { useStudio } from "@/lib/canvas/store";

const BillingContext = createContext<ReturnType<typeof useBilling> | null>(null);

export function StudioBilling({ children }: { children: ReactNode }) {
  const billing = useBilling();
  const { refresh } = billing;

  // Refresh when a script is accepted and when it finishes, including resumed jobs and refunds.
  useEffect(() => useStudio.subscribe((state, previous) => {
    if (state.pendingScriptId !== previous.pendingScriptId ||
        (previous.scriptStatus === "writing" && state.scriptStatus !== "writing")) {
      void refresh();
    }
  }), [refresh]);

  return (
    <BillingContext.Provider value={billing}>
      {children}
      {billing.panel}
    </BillingContext.Provider>
  );
}

export function useStudioBilling() {
  const billing = useContext(BillingContext);
  if (!billing) throw new Error("Studio billing is missing.");
  return billing;
}

export function useStartIdea() {
  const { balance, loading, signedIn, openPlans } = useStudioBilling();

  const needsPlan = useStudio((state) =>
    !loading && (!signedIn || (balance !== null && balance < IDEA_COST && !hasScriptRetry(state))),
  );

  async function start() {
    if (loading) return;
    if (needsPlan) return openPlans();
    const studio = useStudio.getState();
    if (studio.script && !window.confirm(
      `Spend ${IDEA_COST} credits to replace your script and discard scene edits? Each MP4 download costs another ${EXPORT_COST} credits on a paid plan.`,
    )) return;
    if (await studio.start() === "insufficient_credits") openPlans();
  }

  return { start, loading, needsPlan };
}

export function IdeaPricing() {
  const { balance, paid } = useStudioBilling();
  const total = fullVideoCredits();
  return (
    <p id="vc-idea-pricing" className="vc-hint vc-idea-pricing">
      {IDEA_COST} credits per idea include the script, voice, images and previews.
      {" "}Each MP4 download requires a paid plan and costs {EXPORT_COST} credits.
      {" "}<strong>One idea with one download costs {total} credits ({formatCreditUSD(total)}).</strong>
      {balance !== null && balance >= IDEA_COST && !paid && (
        <strong>Your free plan covers the preview. Upgrade to download.</strong>
      )}
      {balance !== null && balance >= IDEA_COST && paid && balance < total && (
        <strong>You can preview this idea. You’ll need {total - balance} more credits to download it.</strong>
      )}
    </p>
  );
}
