"use client";

import type { UserSnapshot } from "@/lib/account-snapshot";
import type { BillingSnapshot } from "@/lib/payments/client";
import { useCallback, useEffect, useRef, useState } from "react";

export function useReconciledAccount(initialUser: UserSnapshot, billing: BillingSnapshot | null) {
  const [state, setState] = useState<UserSnapshot>(initialUser);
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

  // A status read can recover a payment or reverse a pack without changing
  // the plan. Its creditBalance counts pack grants, not the spendable wallet.
  // Read the app ledger once per reconciliation, never per picker open.
  useEffect(() => {
    if (!billing?.signedIn) return;
    const timer = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(timer);
  }, [billing, refresh]);

  return { account, state, refresh };
}
