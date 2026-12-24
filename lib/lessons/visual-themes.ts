// The storyboard can select one preset. All paint values stay renderer-owned.
export const VISUAL_THEMES = ["navy", "teal", "parchment", "coral"] as const;
export type VisualTheme = (typeof VISUAL_THEMES)[number];

export type LessonPalette = {
  background: string;
  center: string;
  dots: string;
  text: string;
  rule: string;
  fills: readonly string[];
  accents: readonly string[];
  light?: true;
};

const navy = ["#ffcb58", "#6ce4f6", "#ff725e", "#95efd2", "#baa1ff"];

const palettes: Record<VisualTheme, LessonPalette> = {
  navy: {
    background: "#10223b", center: "#1a4261", dots: "#85bdd4", text: "#fff5dd", rule: "#38617a",
    fills: navy, accents: navy,
  },
  teal: {
    background: "#edf5ef", center: "#fbfaf3", dots: "#77ab9c", text: "#123632", rule: "#567f76",
    fills: ["#9edccc", "#bdd9ed", "#f6c8ae", "#d4e2a8", "#dfcff1"],
    accents: ["#175e55", "#235273", "#923b27", "#4a5b21", "#654385"], light: true,
  },
  parchment: {
    background: "#f0e3cf", center: "#fff7ea", dots: "#b48a65", text: "#30271f", rule: "#8d6d55",
    fills: ["#efbb9d", "#d4dfba", "#f0d2a3", "#e1c9d6", "#cbdddc"],
    accents: ["#8b3f28", "#485730", "#774f20", "#71405a", "#365e5c"], light: true,
  },
  coral: {
    background: "#fff0db", center: "#fff9ec", dots: "#e6a583", text: "#41271f", rule: "#a3705b",
    fills: ["#ffb29c", "#fed887", "#b8e4d2", "#cdd8fa", "#e7cdf1"],
    accents: ["#972f24", "#795212", "#295d4d", "#3f518b", "#714177"], light: true,
  },
};

export function visualTheme(value: unknown): VisualTheme | undefined {
  return VISUAL_THEMES.find(theme => theme === value);
}

export function lessonPalette(value?: VisualTheme): LessonPalette {
  return palettes[visualTheme(value) ?? "navy"];
}

export const visualThemeDirection = "Choose one theme for the tone of the whole video. Use teal for calm clinical or nature explanations, parchment for reflective or historical topics, coral for playful or hands-on lessons, and navy for technical, space, or otherwise neutral topics. Return just its preset name in the theme field.";
