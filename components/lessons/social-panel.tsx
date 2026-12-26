"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Send, X } from "lucide-react";
import { exportCost } from "@/lib/billing/pricing";
import { socialLabels, socialPlatforms, type Publication, type SocialAccount, type SocialPlatform } from "@/lib/social/types";
import styles from "./studio.module.css";

type SocialState = { available: SocialPlatform[]; accounts: SocialAccount[]; posts: Publication[] };
const empty: SocialState = { available: [], accounts: [], posts: [] };
const returnMessages: Record<string, string> = {
  connected: "Account connected.",
  cancelled: "Connection cancelled.",
  "no-pages": "No Facebook Pages with publishing access were found.",
  error: "Couldn’t connect the account. Try again.",
};

async function request<T>(path: string, data?: object): Promise<T> {
  const response = await fetch("/api/social" + path, {
    cache: "no-store",
    ...(data && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.error ?? "Something went wrong. Try again.");
  return result as T;
}

function displayError(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
}

export function takeSocialReturn() {
  const url = new URL(window.location.href);
  const result = url.searchParams.get("social");
  if (!result) return "";
  url.searchParams.delete("social");
  window.history.replaceState(null, "", url);
  return returnMessages[result] ?? "";
}

export default function SocialPanel({ lesson, title, paid, refreshBilling, notice, onClose }: {
  lesson?: string; title?: string; paid?: boolean; refreshBilling?: () => Promise<void>; notice?: string; onClose?: () => void;
}) {
  const publishing = !!lesson;
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [social, setSocial] = useState<SocialState>(empty);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(notice ?? "");
  const [caption, setCaption] = useState(title ?? "");
  const [destination, setDestination] = useState("");
  const [unconfirmed, setUnconfirmed] = useState(false);
  const locked = useRef(false);
  const query = lesson ? "?lesson=" + encodeURIComponent(lesson) : "";

  const load = useCallback(async (check?: Pick<SocialAccount, "platform" | "id">) => {
    try {
      setSocial(await request<SocialState>(query + (query && check ? "&" + new URLSearchParams({ check: "1", platform: check.platform, account: check.id }) : "")));
      setUnconfirmed(false);
    } catch (error) {
      setMessage(displayError(error));
    } finally {
      setLoaded(true);
    }
  }, [query]);

  const open = useCallback(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    void load();
  }, [load]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!publishing) { open(); return; }
      const result = takeSocialReturn();
      if (result) {
        setMessage(result);
        open();
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open, publishing]);

  async function connect(platform: SocialPlatform) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setMessage("");
    try {
      const { url } = await request<{ url: string }>("/authorize", { platform, lesson });
      window.location.assign(url);
    } catch (error) {
      setMessage(displayError(error));
      locked.current = false;
      setBusy(false);
    }
  }

  async function unlink(account: SocialAccount) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setMessage("");
    try {
      await request("", { action: "disconnect", platform: account.platform, account: account.id });
      await load();
      setMessage("Account disconnected.");
    } catch (error) { setMessage(displayError(error)); }
    finally { locked.current = false; setBusy(false); }
  }

  const availableAccounts = social.accounts.filter(a => social.available.includes(a.platform));
  const key = (account: SocialAccount) => account.platform + ":" + account.id;
  const usable = availableAccounts.filter(a => !a.reconnect);
  const account = usable.find(a => key(a) === destination) ?? usable[0];
  const post = social.posts.find(p => p.platform === account?.platform && p.account_id === account?.id);
  const platform = account?.platform;
  const accountId = account?.id;
  const postState = post?.state;
  const postUrl = post?.url;
  useEffect(() => {
    if (!platform || !accountId || postUrl || (postState !== "submitted" && postState !== "published")) return;
    let checks = 0;
    const timer = window.setInterval(() => {
      if (!dialog.current?.open || ++checks > 6) window.clearInterval(timer);
      else void load({ platform, id: accountId });
    }, 8000);
    return () => window.clearInterval(timer);
  }, [platform, accountId, load, postState, postUrl]);
  async function publish() {
    if (!lesson || !account || !paid || locked.current || unconfirmed) return;
    locked.current = true;
    setBusy(true);
    setMessage("");
    try {
      const { post } = await request<{ post: Publication }>("", {
        action: "publish", lesson, platform: account.platform, account: account.id, caption,
      });
      setSocial(current => ({ ...current, posts: [...current.posts.filter(p =>
        p.platform !== post.platform || p.account_id !== post.account_id), post] }));
    } catch (error) {
      setMessage(displayError(error));
      setUnconfirmed(true);
      await load();
    } finally {
      void refreshBilling?.();
      locked.current = false;
      setBusy(false);
    }
  }

  const heading = publishing ? "Publish video" : "Connected accounts";
  return <>
    {publishing && <button className={styles.inkButton} type="button" aria-haspopup="dialog" onClick={open}>
      <Send size={16} aria-hidden="true" /> Publish
    </button>}
    <dialog ref={dialog} className={styles.socialDialog} aria-labelledby={id}
      onClose={onClose}>
      <div className={styles.panelHead}>
        <h2 id={id}>{heading}</h2>
        <button className={styles.icon} type="button" aria-label={"Close " + heading.toLowerCase()} onClick={() => dialog.current?.close()}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {!loaded ? <p role="status">Loading accounts…</p> : <>
        {social.available.length === 0 && !message && <p>Direct publishing is unavailable. You can download and post your video manually.</p>}
        <div className={styles.connections}>
          {socialPlatforms.filter(p => social.available.includes(p)).map(platform => <section key={platform}>
            <h3>{socialLabels[platform]}</h3>
            {availableAccounts.filter(a => a.platform === platform).map(a => <div className={styles.connectionRow} key={key(a)}>
              <span>{a.name}</span>
              {a.reconnect && <button type="button" className={styles.secondary} disabled={busy} onClick={() => void connect(platform)}>Reconnect</button>}
              {!publishing && <button type="button" className={styles.secondary} disabled={busy} onClick={() => void unlink(a)}>Disconnect</button>}
            </div>)}
            {(!publishing || !availableAccounts.some(a => a.platform === platform && !a.reconnect)) &&
              <button type="button" className={styles.secondary} disabled={busy} onClick={() => void connect(platform)}>
                Connect {socialLabels[platform]}
              </button>}
          </section>)}
        </div>
        {publishing && usable.length > 0 && <form className={styles.publishForm} onSubmit={event => {
          event.preventDefault();
          void publish();
        }}>
          <label>Post to
            <select value={account ? key(account) : ""} disabled={busy}
              onChange={event => { setDestination(event.target.value); setMessage(""); }}>
              {usable.map(a =>
                <option key={key(a)} value={key(a)}>{socialLabels[a.platform]} · {a.name}</option>)}
            </select>
          </label>
          {post?.state === "published" ? <p role="status">Published. {post.url &&
            <a className={styles.inlineLink} href={post.url} target="_blank" rel="noopener noreferrer">View post</a>}</p>
          : (post?.state === "preparing" && !post.retryable) || post?.state === "submitted" ?
            <p role="status">{post.state === "preparing" ? "Preparing your reel." : "Waiting for Meta. Check the status or look for the reel on your account."}</p>
          : <>
            <label>Caption<textarea value={caption} onChange={event => setCaption(event.target.value)} rows={3} maxLength={2200} disabled={busy} /></label>
            {post?.state === "failed" && <p role="status">The post failed. Your publishing credits were returned.</p>}
            {paid ? <button className={styles.primary} type="submit" disabled={busy || unconfirmed}>
              {busy ? "Publishing…" : `${post?.state === "failed" || post?.retryable ? "Retry publish" : "Publish now"} · ${exportCost("video.mp4")} credits`}
            </button> : <p>Publishing requires a paid plan.</p>}
          </>}
          {(unconfirmed || post && !post.url && post.state !== "failed") &&
            <button type="button" className={styles.secondary} disabled={busy} onClick={() => void load(account)}>Check status</button>}
        </form>}
      </>}
      {message && <p role="status">{message}</p>}
    </dialog>
  </>;
}
