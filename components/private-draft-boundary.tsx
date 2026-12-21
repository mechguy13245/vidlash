"use client";

import { useCallback, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { privateDraftSession } from "@/lib/private-draft-session";

export default function PrivateDraftBoundary({ children, clear }: { children: ReactNode; clear?: () => void }) {
  const subscribe = useCallback((listener: () => void) => {
    return privateDraftSession()?.subscribe(() => {
      clear?.();
      listener();
    }) ?? (() => {});
  }, [clear]);
  const ended = useSyncExternalStore(subscribe, () => privateDraftSession()?.getSnapshot() ?? false, () => false);
  useEffect(() => {
    if (ended) clear?.();
  }, [clear, ended]);
  if (!ended) return children;
  return (
    <main className="page">
      <h1 className="normal-case [font-family:inherit] [font-weight:650] tracking-[-0.045em] leading-[1.1] text-balance">Your browser draft was cleared</h1>
      <p role="status">Sign-out was requested in another tab. Your saved videos have not been deleted.</p>
      {/* A full navigation starts a new editor session after the account action. */}
      <button type="button" onClick={() => {
        // A client navigation would retain the ended in-memory session.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/login");
      }}>Continue to sign in</button>
    </main>
  );
}
