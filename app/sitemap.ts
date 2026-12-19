import type { MetadataRoute } from "next";
import { publicOrigin } from "@/lib/public-origin";

// The creator is the only public landing page. Library URLs, draft text
// and per-account media must never be enumerated here.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: publicOrigin + "/" }];
}
