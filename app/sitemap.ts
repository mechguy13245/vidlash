import type { MetadataRoute } from "next";
import { publicOrigin } from "@/lib/public-origin";

// Public pages only: the creator first, then pricing. Library URLs, draft
// text and per-account media must never be enumerated here.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: publicOrigin + "/" }, { url: publicOrigin + "/pricing" }];
}
