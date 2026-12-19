// Shared by the client, request validator and renderer. Old jobs have no style.
export const CAPTION_STYLES = ["pop", "marker", "classic"] as const;
export type CaptionStyle = (typeof CAPTION_STYLES)[number];
export const DEFAULT_CAPTION_STYLE: CaptionStyle = "pop";

export function normalizeCaptionStyle(value: unknown): CaptionStyle {
  return CAPTION_STYLES.find((style) => style === value) ?? DEFAULT_CAPTION_STYLE;
}
