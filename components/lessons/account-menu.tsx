"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, CircleUserRound, X } from "lucide-react";
import AccountForm from "@/app/account/account-form";
import type { Profile } from "@/lib/db/schema";
import { endPrivateDraftSession } from "@/lib/private-draft-session";
import SocialPanel, { takeSocialReturn } from "./social-panel";
import styles from "./studio.module.css";

type Identity = { email: string | null };
type ProfileDetails = { email: string; userId: string; databaseReady: boolean; profile: Profile | null };
export default function AccountMenu({ balance, openPlans }: { balance: number | null; openPlans: () => void }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);
  const profileDialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [identity, setIdentity] = useState<Identity>();
  const [identityError, setIdentityError] = useState(false);
  const [connected, setConnected] = useState<string>();
  const [profile, setProfile] = useState<ProfileDetails>();
  const [profileError, setProfileError] = useState(false);

  useEffect(() => {
    function outside(event: PointerEvent) {
      if (menu.current?.open && !menu.current.contains(event.target as Node)) menu.current.open = false;
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || !menu.current?.open) return;
      menu.current.open = false;
      summary.current?.focus();
    }
    // The video panel consumes its own OAuth return once the video loads.
    if (!window.location.hash.startsWith("#watch/")) {
      const notice = takeSocialReturn();
      if (notice) queueMicrotask(() => setConnected(notice));
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);

  async function loadIdentity() {
    setIdentityError(false);
    try {
      const response = await fetch("/api/account", { cache: "no-store" });
      if (!response.ok) throw new Error();
      setIdentity(await response.json());
    } catch { setIdentityError(true); }
  }

  function closeMenu() {
    if (menu.current) menu.current.open = false;
    summary.current?.focus();
  }

  async function openProfile() {
    closeMenu();
    profileDialog.current?.showModal();
    setProfileError(false);
    try {
      const response = await fetch("/api/account?profile=1", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.userId) throw new Error();
      setProfile(result);
    } catch { setProfileError(true); }
  }

  return <div className={styles.accountSlot}>
    <details ref={menu} className={styles.accountMenu} onToggle={(event) => {
      if (event.currentTarget.open) void loadIdentity();
    }}>
      <summary ref={summary} className={styles.accountLink}>
        <CircleUserRound size={17} aria-hidden="true" /> My Account <ChevronDown size={15} aria-hidden="true" />
      </summary>
      <div className={styles.accountPopover}>
        {identityError ? <button type="button" onClick={() => void loadIdentity()}>Retry account details</button>
          : identity?.email ? <p className={styles.accountEmail}>{identity.email}</p>
          : identity ? <a href="/login">Sign in</a> : <p role="status">Loading account…</p>}
        {balance !== null && <p>{balance.toLocaleString("en-US")} {balance === 1 ? "credit" : "credits"}</p>}
        <button type="button" aria-haspopup="dialog" onClick={() => { closeMenu(); openPlans(); }}>Plans and credits</button>
        <button type="button" aria-haspopup="dialog" onClick={() => { closeMenu(); setConnected(""); }}>Connected accounts</button>
        {identity?.email && <>
          <button type="button" aria-haspopup="dialog" onClick={() => void openProfile()}>Profile settings</button>
          <form method="post" action="/auth/signout" onSubmit={endPrivateDraftSession}>
            <button type="submit">Sign out</button>
          </form>
        </>}
      </div>
    </details>
    {connected !== undefined && <SocialPanel notice={connected} onClose={() => { setConnected(undefined); summary.current?.focus(); }} />}
    <dialog ref={profileDialog} className={styles.socialDialog} aria-labelledby={heading} onClose={() => summary.current?.focus()}>
      <div className={styles.panelHead}>
        <h2 id={heading}>Profile settings</h2>
        <button type="button" className={styles.icon} aria-label="Close profile settings" onClick={() => profileDialog.current?.close()}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {profileError ? <p role="status">Couldn’t load your profile. Reopen profile settings to retry.</p>
        : profile ? <AccountForm {...profile} showSignOut={false} /> : <p role="status">Loading profile…</p>}
    </dialog>
  </div>;
}
