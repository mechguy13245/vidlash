// Provider offsets are measured in seconds. The worker converts them to its
// frame clock once so a caption revision keeps the same word boundaries.
export type NarrationWord = { text: string; start: number; end: number };

export function parseNarrationWords(text: string, value: unknown, audioSeconds: number): NarrationWord[] {
  const invalid = () => new Error("Narration word timings do not match the recording.");
  const tokens = text.match(/\S+/gu) ?? [];
  if (!tokens.length || !Number.isFinite(audioSeconds) || audioSeconds <= 0 ||
    !value || typeof value !== "object" || !("version" in value) || value.version !== 1 ||
    !("words" in value) || !Array.isArray(value.words) || value.words.length !== tokens.length) throw invalid();
  let previousEnd = 0;
  return value.words.map((word, index) => {
    if (!word || typeof word !== "object" || word.text !== tokens[index] ||
      !Number.isFinite(word.start) || !Number.isFinite(word.end) ||
      word.start < previousEnd || word.end <= word.start || word.end > audioSeconds) throw invalid();
    previousEnd = word.end;
    return { text: tokens[index], start: word.start, end: word.end };
  });
}
