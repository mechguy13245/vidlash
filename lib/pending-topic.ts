/**
 * A topic typed on the landing page travels as ?topic= to sign-up/sign-in.
 * The auth page parks it here, and the studio picks it up after sign-in, so it
 * survives both the email and the Google (OAuth round-trip) flows.
 */
const KEY = "vidlash-pending-topic";

export function cleanTopic(raw: unknown): string {
  return typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, 140) : "";
}

export function savePendingTopic(topic: string) {
  const t = cleanTopic(topic);
  if (t) window.localStorage.setItem(KEY, t);
}

export function takePendingTopic(): string {
  const t = cleanTopic(window.localStorage.getItem(KEY));
  window.localStorage.removeItem(KEY);
  return t;
}
