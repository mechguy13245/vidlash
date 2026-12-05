"use client";
import { useSyncExternalStore } from "react";

/**
 * The visitor's mute choice for showcase videos, shared by every page and kept
 * across visits (localStorage). Switching between sign-in and sign-up keeps it.
 */
const KEY = "vidlash-muted";
const EVENT = "vidlash-muted-change";

function read() {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => e.key === KEY && onChange();
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function setMutedPref(muted: boolean) {
  try {
    window.localStorage.setItem(KEY, muted ? "1" : "0");
  } catch {
    /* Private mode: the choice lasts for this page only. */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Current mute choice, and whether it is known yet (false during server render). */
export function useMutedPref() {
  return useSyncExternalStore(subscribe, read, () => false);
}

export { read as readMutedPref };
