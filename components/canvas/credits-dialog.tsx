"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import Link from "next/link";
import { useStudio } from "@/lib/canvas/store";

const testing = process.env.NEXT_PUBLIC_VIDLASH_OFFLINE === "1";

export default function CreditsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const key = useRef("");
  const credits = useStudio((s) => s.credits);
  const known = useStudio((s) => s.creditsKnown);
  const refresh = useStudio((s) => s.refreshCredits);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const element = dialog.current;
    if (open && !element?.open) element?.showModal();
    if (!open && element?.open) element.close();
  }, [open]);
  async function refill() {
    if (busy) return;
    setBusy(true);
    try {
      key.current ||= crypto.randomUUID();
      const response = await fetch("/api/credits/checkout", {
        method: "POST",
        signal: AbortSignal.timeout(15000),
        headers: { "Content-Type": "application/json", "Idempotency-Key": key.current },
        body: JSON.stringify({ planId: "local-test" }),
      });
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (result?.test !== true || ![0, 50].includes(result.added) || !Number.isFinite(result.balance)) throw new Error();
      key.current = "";
      useStudio.setState({ credits: result.balance, creditsKnown: true });
      void refresh();
      setNotice(result.added ? "50 test credits added." : "Credits already added.");
    } catch {
      setNotice("Couldn’t confirm the balance. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="vc-credits-title"
      onCancel={onClose}
      onClose={() => {
        setNotice("");
        if (open) onClose();
      }}
      className="fixed inset-0 m-auto w-[min(420px,92vw)] rounded-3xl border border-[#e4d6cf] bg-[#fffaf2] p-7 text-[#211a17] shadow-lg backdrop:bg-[#211a17]/45"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute right-4 top-4 grid size-10 place-items-center rounded-lg border-0 bg-transparent hover:bg-[#f4e6df]"
      >
        <X size={20} />
      </button>
      <h2 id="vc-credits-title" className="m-0 pr-9 text-2xl">
        {testing ? "Test credits" : "Studio credits"}
      </h2>
      <p className="my-4 text-3xl font-bold">{known ? credits : "—"} remaining</p>
      <p className="mb-5 text-sm leading-6">
        {testing
          ? "Free test credits reset when the server restarts."
          : "Credit purchases are unavailable."}
      </p>
      {testing && (
        <button
          type="button"
          disabled={busy}
          className="mb-3 min-h-11 w-full rounded-xl border-0 bg-[#bb1833] px-3 py-2 font-semibold text-white"
          onClick={refill}
        >
          {busy ? "Adding…" : "Add 50 test credits"}
        </button>
      )}
      <p role="status" className="m-0 text-sm">
        {notice}
      </p>
      <Link className="mt-4 inline-block text-sm text-[#ab1027] underline" href="/">
        Open free video creator
      </Link>
    </dialog>
  );
}
