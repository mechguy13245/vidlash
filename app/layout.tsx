import { CREDIT_PACKS } from "@/lib/payments/catalog";
import { GATEWAY_IDS } from "@/lib/payments/types";
import Script from "next/script";
import { ResumeLandingCheckout } from "@/lib/payments/landing-checkout";
import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import "@fontsource/archivo-black/latin-400.css";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_TITLE_TEMPLATE } from "@/components/marketing/site";
import { publicOrigin } from "@/lib/public-origin";
import "./globals.css";

export const metadata: Metadata = {
  // Share cards need absolute URLs. publicOrigin comes from NEXT_PUBLIC_SITE_URL,
  // or the production site when it is unset, and never from a request Host header.
  metadataBase: new URL(publicOrigin),
  title: { default: SITE_TITLE, template: SITE_TITLE_TEMPLATE },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  appleWebApp: { title: SITE_NAME, capable: false },
  // Each page's title and description fill og:* and twitter:*. The images come
  // from app/opengraph-image.tsx and app/twitter-image.tsx. A page that sets its
  // own openGraph replaces this object and must then list the image itself.
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_US" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={GeistSans.variable}>
      <body>
        {process.env.POSTHOG_PROJECT_TOKEN && (
          <Script
            id="helion-analytics"
            src="/helion-analytics.js"
            strategy="beforeInteractive"
            data-credit-packs={CREDIT_PACKS.map(pack => pack.id).join(",")}
            data-gateways={GATEWAY_IDS.join(",")}
            data-product="vidlash"
            data-surface="app"
            data-project-token={process.env.POSTHOG_PROJECT_TOKEN}
          />
        )}
        <ResumeLandingCheckout />
        {children}
      </body>
    </html>
  );
}
