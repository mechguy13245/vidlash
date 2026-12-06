"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Clock, Coins, X } from "lucide-react";
import { DEFAULT_PLANS, USD_PER_CREDIT, fullVideoCredits } from "@/lib/billing/pricing";
import { ApiError, getPlans, startCheckout, type PlansResponse } from "@/lib/canvas/api-engine";
import { useStudio } from "@/lib/canvas/store";
import { cn } from "@/lib/utils";

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const usd2 = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (n: number) => n.toLocaleString("en-US");

const FALLBACK: PlansResponse = {
  usdPerCredit: USD_PER_CREDIT,
  costs: { script: 0, voice: 0, visuals: 0, render: 0, video60s: fullVideoCredits(6) },
  checkoutAvailable: false,
  plans: DEFAULT_PLANS.map((p) => ({
    ...p,
    centsPerCredit: Math.round((p.priceUsd / p.credits) * 1000) / 10,
    videos60s: Math.floor(p.credits / fullVideoCredits(6)),
  })),
};

/** The "Top up" screen. Packs are shown; checkout is not live yet. */
export default function CreditsDialog({ open, onClose: close }: { open: boolean; onClose: () => void }) {
  const credits = useStudio((s) => s.credits);
  const known = useStudio((s) => s.creditsKnown);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [data, setData] = useState<PlansResponse>(FALLBACK);
  const [notice, setNotice] = useState("");
  const onClose = useCallback(() => {
    setNotice("");
    close();
  }, [close]);

  // Plans come from the database (GET /api/plans); the built-in list shows until they arrive.
  useEffect(() => {
    if (!open) return;
    getPlans().then(setData, () => {});
  }, [open]);

  const buy = async (planId: string) => {
    try {
      const out = await startCheckout(planId);
      if (out.checkoutUrl) window.location.assign(out.checkoutUrl);
    } catch (error) {
      setNotice(
        error instanceof ApiError && error.status === 401
          ? "Sign in to buy credits."
          : "Checkout is coming soon. We'll let you know when crypto payments are live.",
      );
    }
  };

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[200] grid place-items-center overflow-y-auto bg-[#211a17]/45 p-4 backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="vc-credits-title"
            className="relative w-full max-w-[880px] rounded-3xl border border-[#e4d6cf] bg-[#fffaf2] p-6 text-[#211a17] shadow-[0_30px_80px_rgba(33,26,23,0.35)] md:p-8"
            initial={{ y: 16, scale: 0.98 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 16, scale: 0.98 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute right-4 top-4 grid size-9 place-items-center rounded-lg border-0 bg-transparent text-[#786b63] hover:bg-[#f4e6df] hover:text-[#211a17]"
            >
              <X className="size-5" />
            </button>

            <div className="flex flex-wrap items-end justify-between gap-4 pr-10">
              <div>
                <h2 id="vc-credits-title" className="m-0 text-3xl leading-tight [font-family:var(--display)]">
                  Top up your wallet
                </h2>
                <p className="m-0 mt-1 text-sm text-[#786b63]">Pick a pack. Bigger packs cost less per credit.</p>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-[#e4d6cf] bg-white px-3 py-2 text-sm">
                <Coins className="size-4 text-[#c8203a]" />
                Balance <strong className="text-base">{known ? num(credits) : "—"}</strong>
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {data.plans.map((pack) => {
                const featured = pack.tag === "Most popular";
                return (
                  <section
                    key={pack.id}
                    className={cn(
                      "relative flex flex-col rounded-2xl border bg-white p-5",
                      featured ? "border-[#c8203a] shadow-[0_6px_0_#211a17]" : "border-[#e4d6cf]",
                    )}
                  >
                    {pack.tag && (
                      <span
                        className={cn(
                          "absolute -top-3 left-5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide",
                          featured ? "bg-[#c8203a] text-white" : "bg-[#211a17] text-[#faf7f2]",
                        )}
                      >
                        {pack.tag}
                      </span>
                    )}
                    <p className="m-0 text-sm font-semibold uppercase tracking-wide text-[#786b63]">{pack.name}</p>
                    <p className="m-0 mt-1 text-4xl leading-none [font-family:var(--display)]">{usd(pack.priceUsd)}</p>
                    <p className="m-0 mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-lg font-semibold">
                      {num(pack.credits)} credits
                      {pack.bonusPct > 0 && (
                        <span className="whitespace-nowrap rounded-md bg-[#f4e6df] px-1.5 py-0.5 text-xs font-bold text-[#c8203a]">+{pack.bonusPct}% bonus</span>
                      )}
                    </p>
                    <ul className="m-0 mt-4 flex list-none flex-col gap-2 p-0 text-sm text-[#4a3f39]">
                      <li className="flex gap-2">
                        <Check className="mt-0.5 size-4 shrink-0 text-[#c8203a]" />
                        About {num(pack.videos60s)} videos (60 s)
                      </li>
                      <li className="flex gap-2">
                        <Check className="mt-0.5 size-4 shrink-0 text-[#c8203a]" />
                        {usd2(pack.priceUsd / (pack.credits / 100))} per 100 credits
                      </li>
                      <li className="flex gap-2">
                        <Check className="mt-0.5 size-4 shrink-0 text-[#c8203a]" />
                        Pay once with crypto
                      </li>
                    </ul>
                    <button
                      type="button"
                      disabled={!data.checkoutAvailable}
                      onClick={() => void buy(pack.id)}
                      className="mt-5 flex h-11 w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-dashed border-[#c9b8ae] bg-[#faf3ee] text-sm font-semibold text-[#786b63]"
                    >
                      <Clock className="size-4" />
                      Checkout coming soon
                    </button>
                  </section>
                );
              })}
            </div>

            <p className="m-0 mt-5 text-center text-xs text-[#786b63]" role="status">
              {notice || "Crypto checkout is on its way. Failed videos are always refunded in credits."}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
