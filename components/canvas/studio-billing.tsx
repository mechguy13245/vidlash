"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useBilling } from "@/components/billing/use-billing";
import { EXPORT_COST, IDEA_COST, fullVideoCredits } from "@/lib/billing/pricing";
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

/** One short line under the start button. The plans view has the full price list. */
export function IdeaPricing() {
  const { balance, paid, openPlans } = useStudioBilling();
  // A paid plan that covers the script but not script + one MP4.
  const shortfall = paid && balance !== null && balance >= IDEA_COST ? Math.max(0, fullVideoCredits() - balance) : 0;
  return (
    <div className="vc-hint vc-idea-pricing">
      {/* Only the facts describe the buttons, not the "How credits work" label. */}
      <p id="vc-idea-pricing">
        {IDEA_COST} credits include the script, voice, images and previews.{" "}
        {shortfall
          ? `You’ll need ${shortfall} more credits to download the MP4.`
          : paid
            ? `Each MP4 download costs ${EXPORT_COST} credits.`
            : "MP4 downloads need a paid plan."}
      </p>
      <button type="button" className="vc-link nodrag" aria-haspopup="dialog" onClick={openPlans}>
        How credits work
      </button>
    </div>
  );
}
