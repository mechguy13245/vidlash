"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { authMessage } from "@/lib/auth-messages";
import { endPrivateDraftSession } from "@/lib/private-draft-session";

export default function SignOutForm({ children, buttonClassName }: { children?: ReactNode; buttonClassName?: string }) {
  const submitting = useRef(false);
  const [status, setStatus] = useState<"idle" | "pending" | "failed">("idle");

  async function signOut(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setStatus("pending");
    try {
      const response = await fetch("/auth/signout", {
        method: "POST",
        headers: { Accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok || (await response.json()).ok !== true) throw new Error();
    } catch {
      submitting.current = false;
      setStatus("failed");
      return;
    }
    // Ends every mounted editor, including the one containing this form.
    endPrivateDraftSession();
    // A client navigation would keep the ended session in memory.
    window.location.replace("/login");
  }

  return (
    <form method="post" action="/auth/signout" onSubmit={signOut}>
      {children}
      <button type="submit" className={buttonClassName} disabled={status === "pending"}>
        {status === "pending" ? "Signing out…" : "Sign out"}
      </button>
      {status === "failed" && <p role="alert">{authMessage("signout")}</p>}
    </form>
  );
}
