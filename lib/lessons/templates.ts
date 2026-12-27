export const TEMPLATE_IDS = ["classic", "story"] as const;
export type VideoTemplate = typeof TEMPLATE_IDS[number];
export const DEFAULT_TEMPLATE: VideoTemplate = "classic";

export function isVideoTemplate(value: unknown): value is VideoTemplate {
  return TEMPLATE_IDS.some(id => id === value);
}

type TemplateCard = {
  name: string;
  title: string;
  preview: string;
  /** Positive ranks are editorial trend picks. Highest rank is shown first. */
  trendRank: number;
};

// Stable IDs belong to saved lessons. Changing the shelf order never changes a draft.
const catalog = {
  classic: { name: "Classic", title: "How do rainbows form?", preview: "/lesson-previews/0", trendRank: 0 },
  story: { name: "Story mode", title: "Stoicism in one text message", preview: "/template-previews/story", trendRank: 100 },
} satisfies Record<VideoTemplate, TemplateCard>;

export const VIDEO_TEMPLATES = TEMPLATE_IDS.map(id => ({
  id, ...catalog[id], trending: catalog[id].trendRank > 0,
})).sort((a, b) => b.trendRank - a.trendRank);
