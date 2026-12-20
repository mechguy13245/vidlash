// Build links from operator configuration. Never trust a request Host header.
const fallback = "https://app.vidlash.si";

// A malformed setting must not take down every page that renders metadata.
function configuredOrigin(value: string | undefined) {
  try {
    return new URL(value || fallback).origin;
  } catch {
    console.error("[config] NEXT_PUBLIC_SITE_URL is not a valid URL; using the production origin.");
    return fallback;
  }
}

export const publicOrigin = configuredOrigin(process.env.NEXT_PUBLIC_SITE_URL);
