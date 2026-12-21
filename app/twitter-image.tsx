import { SHARE_IMAGE_ALT, SHARE_IMAGE_SIZE } from "@/components/marketing/site";

export const alt = SHARE_IMAGE_ALT;
export const size = SHARE_IMAGE_SIZE;
export const contentType = "image/png";

// The same card as app/opengraph-image.tsx, for X's summary_large_image.
export default async function TwitterImage() {
  const { shareImage } = await import("@/components/marketing/share-image");
  return shareImage();
}
