import { SHARE_IMAGE_ALT, SHARE_IMAGE_SIZE } from "@/components/marketing/site";

export const alt = SHARE_IMAGE_ALT;
export const size = SHARE_IMAGE_SIZE;
export const contentType = "image/png";

// Pages import this module for the alt text and size, so load the fonts,
// the example art and the renderer only when the image itself is generated.
export default async function OpenGraphImage() {
  const { shareImage } = await import("@/components/marketing/share-image");
  return shareImage();
}
