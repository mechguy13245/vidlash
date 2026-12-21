// Build links from operator configuration. Never trust a request Host header.
const fallback = "https://app.vidlash.si";

// A malformed setting must not take down every page that renders metadata.
// "localhost:3000" parses with the scheme "localhost:" and an opaque "null"
// origin, so accept only http(s) URLs with a real origin.
function configuredOrigin(value: string | undefined) {
  if (!value) return fallback;
  try {
    const url = new URL(value);
    if ((url.protocol === "http:" || url.protocol === "https:") && url.origin !== "null") return url.origin;
  } catch {}
  console.error("[config] NEXT_PUBLIC_SITE_URL must be an http(s) URL; using the production origin.");
  return fallback;
}

export const publicOrigin = configuredOrigin(process.env.NEXT_PUBLIC_SITE_URL);
