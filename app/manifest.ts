import type { MetadataRoute } from "next";
import { PAPER, SITE_DESCRIPTION, SITE_NAME } from "@/components/marketing/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    start_url: "/",
    // A home-screen shortcut opens the normal browser, so sign-in links and
    // downloads keep working as they do on the web.
    display: "browser",
    background_color: PAPER,
    theme_color: PAPER,
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
