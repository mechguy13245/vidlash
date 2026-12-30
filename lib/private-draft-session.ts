const ownerKey = "vidlash-draft-owner";
const epochKey = "vidlash-private-session";
const channelName = "vidlash-private-session";

function clearTabDrafts(storage: Storage) {
  storage.removeItem(ownerKey);
  storage.removeItem("vidlash-draft");
  storage.removeItem("vidlash-submission");
  for (let i = storage.length - 1; i >= 0; i--) {
    const key = storage.key(i);
    if (key?.startsWith("vidlash:retry:") || key?.startsWith("vidlash-export:")) storage.removeItem(key);
  }
}

/** A page keeps its original session until it is reloaded after sign-out. */
export class PrivateDraftSession {
  private readonly epoch: string;
  private ended = false;
  private owner: string | null = null;
  private readonly listeners = new Set<() => void>();
  private channel?: BroadcastChannel;

  constructor(private readonly browser: Window & typeof globalThis) {
    this.epoch = this.readEpoch();
    // A suspended or closed tab may miss both notifications. Its session
    // storage must be checked before any draft can be restored on a new page.
    try {
      if ((browser.sessionStorage.getItem(epochKey) ?? "") !== this.epoch) clearTabDrafts(browser.sessionStorage);
      browser.sessionStorage.setItem(epochKey, this.epoch);
    } catch { /* Storage may be disabled. */ }
    browser.addEventListener("storage", this.onStorage);
    browser.addEventListener("pageshow", this.check);
    browser.addEventListener("focus", this.check);
    try {
      this.channel = new browser.BroadcastChannel(channelName);
      this.channel.addEventListener("message", this.onBroadcast);
    } catch { /* Storage events still work without BroadcastChannel. */ }
  }

  private readEpoch() {
    try { return this.browser.localStorage.getItem(epochKey) ?? ""; }
    catch { return ""; }
  }

  private onStorage = (event: StorageEvent) => {
    if (event.key === epochKey || event.key === null) this.check();
  };

  private onBroadcast = (event: MessageEvent) => {
    if (typeof event.data === "string" && event.data !== this.epoch) this.close();
  };

  private check = () => {
    if (this.readEpoch() !== this.epoch) this.close();
  };

  private close() {
    if (this.ended) return;
    this.ended = true;
    try {
      clearTabDrafts(this.browser.sessionStorage);
      this.browser.sessionStorage.setItem(epochKey, this.readEpoch());
    } catch { /* A blocked storage API must not interrupt sign-out. */ }
    for (const listener of this.listeners) listener();
  }

  getSnapshot = () => this.ended;

  isActive() {
    this.check();
    return !this.ended;
  }

  /** Bind before restoring drafts. Legacy unowned drafts cannot be attributed safely. */
  bindOwner(owner: string | null) {
    this.owner = null;
    if (!owner || !this.isActive()) return;
    try {
      const tab = this.browser.sessionStorage;
      if (tab.getItem(ownerKey) !== owner) {
        clearTabDrafts(tab);
        tab.setItem(ownerKey, owner);
      }
      this.owner = owner;
    } catch { /* Leave storage disabled if ownership cannot be recorded. */ }
  }

  private ownsTab() {
    if (!this.owner || !this.isActive()) return false;
    try { return this.browser.sessionStorage.getItem(ownerKey) === this.owner; }
    catch { return false; }
  }

  readTab(key: string) {
    if (!this.ownsTab()) return null;
    try { return this.browser.sessionStorage.getItem(key); } catch { return null; }
  }

  writeTab(key: string, value?: string) {
    if (!this.ownsTab()) return false;
    try {
      if (value === undefined) this.browser.sessionStorage.removeItem(key);
      else this.browser.sessionStorage.setItem(key, value);
      return true;
    } catch { return false; }
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    this.check();
    return () => this.listeners.delete(listener);
  };

  end() {
    const next = this.browser.crypto?.randomUUID?.() ?? `${Date.now()}:${Math.random()}`;
    try { this.browser.localStorage.setItem(epochKey, next); } catch { /* Use the channel if storage is blocked. */ }
    try {
      this.browser.localStorage.removeItem("vidlash-canvas-v1");
      this.browser.localStorage.removeItem("vidlash-pending-topic");
    } catch { /* Storage may be blocked independently. */ }
    try { this.channel?.postMessage(next); } catch { /* The storage marker remains authoritative. */ }
    this.close();
  }

  /** Check the shared marker on every write, even before a delayed event arrives. */
  storage = {
    getItem: (key: string) => {
      this.check();
      if (this.ended) return null;
      try { return this.browser.localStorage.getItem(key); } catch { return null; }
    },
    setItem: (key: string, value: string) => {
      this.check();
      if (!this.ended) {
        try { this.browser.localStorage.setItem(key, value); } catch { /* Keep an in-memory editor. */ }
      }
    },
    removeItem: (key: string) => {
      this.check();
      if (!this.ended) {
        try { this.browser.localStorage.removeItem(key); } catch { /* Storage is optional. */ }
      }
    },
  };

  dispose() {
    this.browser.removeEventListener("storage", this.onStorage);
    this.browser.removeEventListener("pageshow", this.check);
    this.browser.removeEventListener("focus", this.check);
    this.channel?.close();
    this.listeners.clear();
  }
}

let session: PrivateDraftSession | undefined;
export function privateDraftSession() {
  if (typeof window === "undefined") return undefined;
  return session ??= new PrivateDraftSession(window);
}

export function endPrivateDraftSession() {
  privateDraftSession()?.end();
}

export function privateDraftActive() {
  return privateDraftSession()?.isActive() ?? true;
}

export function readPrivateTabDraft(key: string) {
  return privateDraftSession()?.readTab(key) ?? null;
}

export function writePrivateTabDraft(key: string, value?: string) {
  return privateDraftSession()?.writeTab(key, value) ?? false;
}
