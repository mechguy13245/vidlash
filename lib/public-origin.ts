// Build links from operator configuration. Never trust a request Host header.
const site = process.env.NEXT_PUBLIC_SITE_URL || "https://app.vidlash.si";
export const publicOrigin = new URL(site).origin;
