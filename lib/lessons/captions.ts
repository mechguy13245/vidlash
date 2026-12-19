import { createTikTokStyleCaptions, type Caption } from "@remotion/captions";
import sharp from "sharp";
import { escapeText, ink, rect } from "./art-tools";
import { normalizeCaptionStyle, type CaptionStyle } from "./caption-styles";
import { FPS, type Cue, type Voice } from "./media-speech";
import { joinCaptionClauses } from "./caption-phrases";

export {
  CAPTION_STYLES as captionStyles,
  DEFAULT_CAPTION_STYLE as defaultCaptionStyle,
  type CaptionStyle,
} from "./caption-styles";

type Recording = Pick<Voice, "cues"> & Partial<Pick<Voice, "pcm" | "rate" | "frames">>;
const toMs = (frame: number) => frame * 1000 / FPS;
const toFrame = (ms: number) => Math.round(ms * FPS / 1000);

// Lesson voices contain phrase timings. Estimate the word boundaries only
// inside that phrase, ignoring quiet frames (including the final scene hold).
function words({ start, end, text }: Cue, { pcm, rate }: Recording): Caption[] {
  const tokens = text.match(/\S+/gu) ?? [];
  if (!tokens.length) return [];
  const bytesPerFrame = 2 * (rate ?? 0) / FPS;
  const energy = pcm && bytesPerFrame ? Array.from({ length: end - start }, (_, i) => {
    const from = (start + i) * bytesPerFrame;
    let sum = 0;
    for (let j = from; j + 1 < Math.min(pcm.length, from + bytesPerFrame); j += 2) {
      sum += pcm.readInt16LE(j) ** 2;
    }
    return sum;
  }) : [];
  const threshold = Math.max(0, ...energy) * 0.025 ** 2;
  const voiced = energy.flatMap((n, i) => n > threshold ? [i + start] : []);
  const weights = tokens.map(word => 1 + Math.min(18, word.length) * 0.24);
  const total = weights.reduce((sum, n) => sum + n, 0);
  const minFrames = Math.min(3, Math.floor((end - start) / tokens.length));
  let cursor = start;
  let elapsed = 0;
  return tokens.map((word, i) => {
    const from = cursor;
    elapsed += weights[i];
    const position = elapsed / total;
    const target = voiced.length >= tokens.length
      ? voiced[Math.round(position * voiced.length)] ?? end
      : start + Math.round(position * (end - start));
    const remaining = tokens.length - i - 1;
    cursor = remaining ? Math.min(end - remaining * minFrames, Math.max(cursor + minFrames, target)) : end;
    return {
      text: i ? " " + word : word,
      startMs: toMs(from),
      endMs: toMs(cursor),
      timestampMs: null,
      confidence: null,
    };
  });
}

export function captionPages(voice: Recording, style: CaptionStyle) {
  const pages = voice.cues.flatMap(cue => {
    const { pages } = createTikTokStyleCaptions({
      captions: words(cue, voice),
      combineTokensWithinMilliseconds: style === "classic" ? Infinity : style === "marker" ? 1350 : 1100,
    });
    // Keep a short last word with its neighbours. Changing the visible
    // groups must never change the timestamps or the downloadable transcript.
    const tail = pages.at(-1);
    const prior = pages.at(-2);
    if (prior && tail?.tokens.length === 1 && tail.durationMs < 800) {
      if (prior.tokens.length >= 3) tail.tokens.unshift(prior.tokens.pop()!);
      else {
        prior.tokens.push(...tail.tokens);
        pages.pop();
      }
    }
    // A split can leave two words flashing for a fraction of a second.
    // Recombine only within this source cue, preserving all word timings.
    if (pages.length > 1 && pages.some(({tokens}) => {
      const duration = (toFrame(tokens.at(-1)!.toMs) - toFrame(tokens[0].fromMs)) / FPS;
      const text = tokens.map(t => t.text).join("").trim();
      return duration < .8 || text.length > 22 * duration;
    })) {
      pages[0].tokens = pages.flatMap(p => p.tokens);
      pages.length = 1;
    }
    return pages.map(({ tokens }) => ({
      start: toFrame(tokens[0].fromMs),
      end: toFrame(tokens[tokens.length - 1].toMs),
      tokens: tokens.map(t => ({ text: t.text.trim(), start: toFrame(t.fromMs), end: toFrame(t.toMs) })),
    }));
  });
  // Keep negation and short qualifications with the statement they govern,
  // including legacy sidecars whose cue boundary split the clause. Preserve
  // every original word timestamp; only the visible page grouping changes.
  return joinCaptionClauses(pages, page => page.tokens.map(token => token.text).join(" "))
    .map(group => ({
      start: group[0].start,
      end: group.at(-1)!.end,
      tokens: group.flatMap(page => page.tokens),
    }));
}

type Page = ReturnType<typeof captionPages>[number];
const WIDTH = 1080;
const HEIGHT = 524;
const SAFE_WIDTH = 832;
const SAFE_HEIGHT = 192;
const styles = {
  pop: { size: 92, family: "Arial Black,DejaVu Sans,sans-serif", weight: 900, gap: 12, padX: 5, padY: 6 },
  marker: { size: 82, family: "Avenir Next,DejaVu Sans,sans-serif", weight: 800, gap: 36, padX: 16, padY: 10 },
  classic: { size: 67, family: "Avenir Next,DejaVu Sans,sans-serif", weight: 600, gap: 20, padX: 22, padY: 12 },
};

function svg(width: number, height: number, content: string) {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}">${content}</svg>`);
}

// Shape each word just once. The alpha bounds include the outline, accents
// and descenders in the installed fallback font. Keep the baseline so a
// highlight never reflows a line or shifts its neighbours.
async function measure(value: string, index: number, style: CaptionStyle) {
  const { size, family, weight } = styles[style];
  const text = style === "pop" ? value.toUpperCase() : value;
  const glyphs = `<text font-family="${family}" font-weight="${weight}" font-size="${size}" text-anchor="middle">${escapeText(text)}</text>`;
  const center = Math.min(8000, Math.ceil(size * (1 + text.length * .75)));
  const baseline = size * 2;
  const shadow = style === "pop"
    ? `<g transform="translate(0 3)" stroke="#030711" stroke-width="14" stroke-linejoin="round">${glyphs}</g>` : "";
  const sample = svg(2 * center, 3 * size,
    `<g transform="translate(${center} ${baseline})">${shadow}<g fill="white">${glyphs}</g></g>`);
  const { data, info } = await sharp(sample).trim({ threshold: 0, lineArt: true }).raw().toBuffer({ resolveWithObject: true });
  const top = -(info.trimOffsetTop ?? 0) - baseline;
  const encode = async (highlight: boolean) => {
    const source = sharp(data, { raw: info });
    if (highlight) source.linear([206 / 255, 1, 88 / 255, 1], [0, 0, 0, 0]); // White to lime, retaining alpha.
    const png = await source.png({ compressionLevel: 1 }).toBuffer();
    return `<image width="${info.width}" height="${info.height}" xlink:href="data:image/png;base64,${png.toString("base64")}"/>`;
  };
  const image = await encode(false);
  const active = style === "pop" ? await encode(true) : image;
  return { index, image, active, top, bottom: top + info.height, width: info.width };
}

type WordBox = Awaited<ReturnType<typeof measure>>;

async function layout(page: Page, style: CaptionStyle) {
  const { gap, padX, padY } = styles[style];
  const width = (line: WordBox[]) => 2 * padX + (line.length - 1) * gap + line.reduce((n, w) => n + w.width, 0);
  const boxes = await Promise.all(page.tokens.map(({ text }, i) => measure(text, i, style)));
  let lines = [boxes];
  if (boxes.length > 1 && width(boxes) > SAFE_WIDTH * 1.1) {
    let best = Infinity;
    for (let i = 1; i < boxes.length; i++) {
      const pair = [boxes.slice(0, i), boxes.slice(i)];
      const cost = Math.max(...pair.map(width)) + (/^(a|an|the|of|to)$/i.test(page.tokens[i - 1].text) ? 90 : 0);
      if (cost < best) { lines = pair; best = cost; }
    }
  } else if (boxes.length === 1 && boxes[0].width > SAFE_WIDTH * 1.6) {
    // A long identifier can fill both lines. Keep each grapheme intact and
    // keep both halves on the same clock. No hyphen is added to the script.
    const parts = [...new Intl.Segmenter().segment(page.tokens[0].text)].map(s => s.segment);
    const cut = Math.ceil(parts.length / 2);
    if (cut < parts.length) {
      lines = await Promise.all([parts.slice(0, cut), parts.slice(cut)].map(async part => [await measure(part.join(""), 0, style)]));
    }
  }
  const arrange = (lines: WordBox[][]) => {
    const rows = lines.map(line => {
      const top = Math.min(...line.map(w => w.top));
      const height = Math.max(...line.map(w => w.bottom)) - top + padY * 2;
      return { line, height, baseline: padY - top, width: width(line) };
    });
    const height = rows.reduce((n, row) => n + row.height, 0) + (rows.length - 1) * 8;
    const scale = Math.min(1, SAFE_HEIGHT / height, SAFE_WIDTH / Math.max(...rows.map(r => r.width)));
    return { rows, height, scale };
  };
  const original = arrange(lines);
  let best = original;
  // A retained qualification can need more room than a short pop fragment.
  // Use at most three rows, inside the same safe band, only when that makes
  // the actual glyphs materially larger. Short captions keep their layout.
  if (boxes.length >= 6 && boxes.length <= 24 && original.scale < 0.8) {
    for (let first = 1; first < boxes.length - 1; first++) {
      for (let second = first + 1; second < boxes.length; second++) {
        const candidate = arrange([boxes.slice(0, first), boxes.slice(first, second), boxes.slice(second)]);
        if (candidate.scale > best.scale) best = candidate;
      }
    }
  }
  return best.scale >= original.scale * 1.12 ? best : original;
}

function draw(geometry: Awaited<ReturnType<typeof layout>>, style: CaptionStyle, active: number, step: number) {
  const { padX, gap } = styles[style];
  const { rows, height, scale } = geometry;
  let y = -height / 2;
  let content = "";
  for (const row of rows) {
    let x = -row.width / 2;
    if (style === "classic") content += rect(x, y, row.width, row.height, 17, "#070b14");
    x += padX;
    for (const word of row.line) {
      const on = active === word.index;
      if (style === "marker" && on) {
        content += rect(x - padX, y, word.width + 2 * padX, row.height, 17, "#7132cf");
      }
      const pop = style === "pop";
      const size = !pop ? 1 : on ? [0.94, 1, 0.985, 0.97][step] : 0.92;
      const center = x + word.width / 2;
      content += `<g transform="translate(${center} ${y + row.baseline}) scale(${size}) translate(${-word.width / 2} ${word.top})">`;
      content += (on ? word.active : word.image) + "</g>";
      x += word.width + gap;
    }
    y += row.height + 8;
  }
  // Centre a little left of the frame to leave room for mobile action icons.
  return `<g transform="translate(512 124) scale(${scale})">${content}</g>`;
}

/** Returns the lower 524 rows of one RGB frame. Reuse only the current
 * page's measurements and the last raster, even for a long narration. */
export function createCaptionRenderer(voice: Recording, requested?: CaptionStyle, background = ink) {
  const style = normalizeCaptionStyle(requested);
  const pages = captionPages(voice, style);
  const base = rect(0, 0, WIDTH, HEIGHT, 0, /^#[\da-f]{6}$/i.test(background) ? background : ink);
  let current: Page | undefined;
  let measured: ReturnType<typeof layout> | undefined;
  let cached: { active: number; step: number; pixels: Promise<Buffer> } | undefined;
  return (frame: number) => {
    const page = pages.find(p => frame >= p.start && frame < p.end);
    if (current !== page) {
      current = page;
      measured = page ? layout(page, style) : undefined;
      cached = undefined;
    }
    const active = page && style !== "classic" ? page.tokens.findLastIndex(t => t.start <= frame) : -1;
    const step = page && style === "pop" && active >= 0 ? Math.min(3, frame - page.tokens[active].start) : 0;
    if (cached && cached.active === active && cached.step === step) return cached.pixels;
    const pixels = Promise.resolve(measured).then(geometry => {
      const content = geometry ? draw(geometry, style, active, step) : "";
      return sharp(svg(WIDTH, HEIGHT, base + content)).removeAlpha().raw().toBuffer();
    });
    cached = { active, step, pixels };
    return pixels;
  };
}
