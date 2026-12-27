import type { Artwork, DiagramFocus } from "./art-diagrams";
import type { Cue } from "./media-speech";

const common = new Set("a an the and or of to in on at for by from with as is are be was were it its this that they their then can may must how why what only not no than more less".split(" "));
const substantial = (word: string) => word.length >= 3 && !common.has(word);

function terms(text: string) {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).map(word => {
    // Tolerate ordinary inflections such as “choose” / “choosing” and
    // “reaction” / “reactions”. Keep function words for phrase matching.
    if (common.has(word)) return word;
    const base = word.replace(/([a-z]{3,})(?:ing|ed|s)$/, "$1");
    return base.length >= 5 ? base.replace(/e$/, "") : base;
  });
}

type Beat = { layer: number; start: number; end: number };

export function spokenBeats(focus: DiagramFocus[], words: Cue[]): Beat[] {
  const spoken = words.flatMap(word => terms(word.text).map(term => ({ ...word, term })));
  const labels = focus.map(area => area.labels.map(terms));
  const contains = (line: string[], phrase: string[]) =>
    line.some((_, offset) => phrase.every((term, i) => line[offset + i] === term));
  return labels.flatMap((group, layer) => {
    // Prefer the longest unambiguous phrase. A single content word is
    // enough only when it belongs uniquely to this diagram region and is
    // spoken once. Keep the same label visible when there is no firm match.
    const candidates = group.flatMap(line => line.flatMap((_, i) =>
      line.slice(i).map((_, j) => line.slice(i, i + j + 1)),
    )).filter(phrase => phrase.some(substantial) &&
      !labels.some((other, i) => i !== layer && other.some(line => contains(line, phrase))),
    ).sort((a, b) => b.length - a.length);
    for (const phrase of candidates) {
      const matches = spoken.flatMap((_, offset) =>
        phrase.every((term, i) => spoken[offset + i]?.term === term) ? [offset] : [],
      );
      if (matches.length === 1) {
        const first = matches[0];
        return [{ layer, start: spoken[first].start, end: spoken[first + phrase.length - 1].end }];
      }
    }
    return [];
  }).sort((a, b) => a.start - b.start);
}

function revealOnBeats(defaults: number[], beats: Beat[], length: number) {
  const gap = 6;
  const anchors = new Map([[0, 0], [defaults.length, length]]);
  let lastLayer = 0;
  let lastFrame = 0;
  for (const { layer, start } of [...beats].sort((a, b) => a.layer - b.layer)) {
    if (!layer || start < lastFrame + gap * (layer - lastLayer) ||
        start > length - gap * (defaults.length - layer)) continue;
    anchors.set(layer, start);
    lastLayer = layer;
    lastFrame = start;
  }
  const fixed = [...anchors.keys()].sort((a, b) => a - b);
  const starts = [0];
  for (let layer = 1; layer < defaults.length; layer++) {
    const next = fixed.find(index => index >= layer)!;
    const latest = anchors.get(next)! - gap * (next - layer);
    starts.push(anchors.get(layer) ?? Math.min(latest, Math.max(starts[layer - 1] + gap, defaults[layer])));
  }
  return starts;
}

/** Keep generic diagram reveals on their spoken cue. The motion treatment
 * belongs to the layout, so recurring diagrams stay visually stable. */
export function directedDrawing(
  artwork: Artwork, words: Cue[], defaults: number[], frameCount: number, whole = false,
): ((frame: number) => string) | undefined {
  const { layers, focus } = artwork;
  if (!focus || frameCount < layers.length * 6) return;
  const beats = spokenBeats(focus, words);
  if (!beats.length) return;
  const starts = whole ? layers.map(() => 0) : revealOnBeats(defaults, beats, frameCount);
  const cumulative = layers.map((_, i) => layers.slice(0, i + 1).join(""));
  return frame => cumulative[starts.findLastIndex(start => start <= frame)];
}
