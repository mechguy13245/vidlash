import "server-only";
import { history } from "../lessons/references/history";
import type { Lesson } from "../lessons/types";

export type NarrationPreset = "tutor" | "documentary" | "story" | "explainer";
export type NarrationLanguage = "en" | "es";
export type NarrationProfile = {
  provider: "sarvam" | "elevenlabs";
  voiceId: string;
  preset: NarrationPreset;
  language: NarrationLanguage;
  pace?: number;
};

type NarratorOptions = {
  env?: Record<string, string | undefined>;
  language?: NarrationLanguage;
  sarvamAvailable?: boolean;
  elevenLabsAvailable?: boolean;
};

const spanishWords = /^(?:agua|al|como|cuando|cómo|de|del|dónde|el|en|es|esta|está|estás|este|hay|hola|la|las|lo|los|más|para|pero|por|porque|puede|que|qué|se|sin|su|tierra|un|una|y)$/u;
const englishWords = /^(?:and|are|for|from|how|in|is|of|on|that|the|this|to|was|what|why|with|you)$/u;

function spanishText(text: string) {
  const unquoted = text.normalize().toLowerCase().replace(/“[^”]*”|"[^"]*"/g, "").trim();
  const words = unquoted.match(/\p{L}+/gu) ?? [];
  const hints = words.filter(word => spanishWords.test(word));
  const english = words.filter(word => englishWords.test(word)).length;
  return (/^[¿¡]/.test(unquoted) && english === 0) ||
    (new Set(hints).size >= 3 && hints.length >= words.length * 0.2 && hints.length > english);
}

export function narrationLanguage(lesson: Lesson): NarrationLanguage {
  if (/^boat\|es\|/.test(lesson.scenes[0]?.visual ?? "")) return "es";
  if (spanishText(lesson.title)) return "es";
  const script = lesson.scenes.map(scene => scene.narration).join(" ");
  return spanishText(script) ? "es" : "en";
}

const historicalTitles = new Set(history.map(entry => entry.title.toLowerCase()));
const historical = /\b(?:history of|historical timeline|documentary[- ]style|ancient|medieval|middle ages|industrial revolution|civil rights movement|roman empire|printing press)\b/i;
const story = /\b(?:bedtime story|short story about|story[- ]style|once upon a time|heartbreak|heartbroken|grief|bereavement|loneliness|friendships?|romantic (?:love|relationships?)|emotional detachment|emotional pain|coping with loss)\b/i;
const tutor = /\b(?:fractions?|denominators?|numerators?|multiplication|subtraction|place value|mental math|long division|algebra|for (?:a child|kids))\b/i;

export function lessonPreset(lesson: Lesson): NarrationPreset {
  const title = lesson.title.trim();
  if (lesson.mode === "calculated" || lesson.scenes.some(scene => /^(?:fraction|pizza)\|/.test(scene.visual)) ||
      tutor.test(title)) return "tutor";
  if (historicalTitles.has(title.toLowerCase()) || /^(?:a )?documentary\b/i.test(title)) return "documentary";
  if (story.test(title) || /^(?:tell|narrate)(?: me)? (?:a|the) story\b/i.test(title) ||
      /^once upon a time\b/i.test(lesson.scenes[0]?.narration ?? "")) return "story";
  if (historical.test(title)) return "documentary";

  // A single illustrative example should not change the narrator for the whole lesson.
  const topicRecurs = (topic: RegExp) =>
    lesson.scenes.filter(({ heading, narration }) => topic.test(heading + " " + narration)).length >=
      Math.max(2, Math.ceil(lesson.scenes.length / 2));
  if (topicRecurs(story)) return "story";
  if (topicRecurs(historical)) return "documentary";
  return "explainer";
}

function allowedVoice(value: string | undefined) {
  const id = value?.trim();
  return id && /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(id) ? id : undefined;
}

export function chooseNarrator(lesson: Lesson, options: NarratorOptions = {}): NarrationProfile | undefined {
  const { env = process.env, sarvamAvailable = true, elevenLabsAvailable = true } = options;
  const language = options.language ?? narrationLanguage(lesson);
  const preset = lessonPreset(lesson);
  if (language === "es") {
    const voiceId = elevenLabsAvailable ? allowedVoice(env.VIDLASH_ELEVENLABS_VOICE_ES) : undefined;
    return voiceId ? { provider: "elevenlabs", voiceId, preset, language } : undefined;
  }
  if (sarvamAvailable && env.VIDLASH_SARVAM_APPROVED_US_ENGLISH === "1" &&
      (preset === "documentary" || preset === "explainer")) {
    const voiceId = allowedVoice(env[`VIDLASH_SARVAM_VOICE_US_${preset.toUpperCase()}`]);
    if (voiceId) return { provider: "sarvam", voiceId, preset, language, pace: preset === "documentary" ? 0.94 : 1 };
  }
  if (elevenLabsAvailable) {
    const voiceId = allowedVoice(env[`VIDLASH_ELEVENLABS_VOICE_US_${preset.toUpperCase()}`]) ??
      allowedVoice(env.VIDLASH_ELEVENLABS_VOICE_US_EXPLAINER) ??
      allowedVoice(env.VIDLASH_ELEVENLABS_VOICE_US_TUTOR);
    if (voiceId) return { provider: "elevenlabs", voiceId, preset, language };
  }
  if (sarvamAvailable && env.VIDLASH_SARVAM_APPROVED_US_ENGLISH === "1") {
    const voiceId = allowedVoice(env[`VIDLASH_SARVAM_VOICE_US_${preset.toUpperCase()}`]) ??
      allowedVoice(env.VIDLASH_SARVAM_VOICE_US_EXPLAINER);
    if (voiceId) return { provider: "sarvam", voiceId, preset, language, pace: preset === "tutor" ? 0.97 : 1 };
  }
}
