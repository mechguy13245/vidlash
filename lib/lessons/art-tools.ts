import { lessonPalette, type LessonPalette } from "./visual-themes";

/** Small SVG primitives for the square illustration between the lesson title and subtitles. */
export const ink = "#10223b";
export const white = "#fff5dd";
export const coral = "#ff725e";
export const gold = "#ffcb58";
export const cyan = "#6ce4f6";
export const mint = "#95efd2";
export const lilac = "#baa1ff";
export const outline = "#38617a";

export function repeat(count: number, draw: (i: number) => string) {
  return Array.from({ length: count }, (_, i) => draw(i)).join("");
}

export function path(d: string, fill: string, stroke = "none", width = 0) {
  return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
}

export function line(d: string, stroke: string, width = 8) {
  return path(d, "none", stroke, width);
}

export function circle(cx: number, cy: number, r: number, fill: string, stroke = "none", width = 0) {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
}

export function rect(x: number, y: number, w: number, h: number, r: number, fill: string, stroke = "none", width = 0) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
}

export function group(content: string, x = 0, y = 0, scale = 1, angle = 0) {
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${content}</g>`;
}

export function opacity(value: number, content: string) {
  return `<g opacity="${value}">${content}</g>`;
}

export function arrow(x: number, y: number, x2: number, y2: number, color: string, width = 10) {
  const length = Math.hypot(x2 - x, y2 - y);
  const head = Math.min(length / 3, width * 2.7);
  return group(
    line(`M0 0H${length - head / 2}`, color, width) + path(`M${length} 0l-${head} -${head * 0.65}v${head * 1.3}Z`, color, color, 3),
    x,
    y,
    1,
    (Math.atan2(y2 - y, x2 - x) * 180) / Math.PI,
  );
}

// All model-supplied values enter the SVG through text nodes only.
export function escapeText(raw: string) {
  return Array.from(raw)
    .filter((c) => {
      const n = c.codePointAt(0)!;
      return n >= 32 && (n < 0xd800 || n > 0xdfff) && n !== 0xfffe && n !== 0xffff;
    })
    .join("")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function units(text: string) {
  return Array.from(text).reduce(
    (sum, c) => sum + (/[ilI.,':;!| ]/.test(c) ? 0.34 : /[WMmw%@]/.test(c) ? 1 : /[a-z0-9]/.test(c) ? 0.65 : /[A-Z]/.test(c) ? 0.8 : 1.07),
    0,
  );
}

/** Centered, bounded text. Prefer natural breaks over shrinking an entire label. */
export function label(value: string, x: number, y: number, maxWidth: number, size = 50, color = white, multiline = false) {
  const text = value.trim().replace(/\s+/g, " ");
  let rows = [text];
  if (multiline && units(text) * size > maxWidth) {
    const words = text.split(" ");
    let best = Infinity;
    for (let i = 1; i < words.length; i++) {
      const parts = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
      const score = Math.max(...parts.map(units));
      if (score < best) {
        best = score;
        rows = parts;
      }
    }
  }
  const fontSize = Math.min(size, maxWidth / Math.max(1, ...rows.map(units)));
  return rows
    .map(
      (row, i) =>
        `<text x="${x}" y="${y + fontSize * (0.34 + 1.1 * (i - (rows.length - 1) / 2))}" text-anchor="middle" font-family="Avenir Next,DejaVu Sans,sans-serif" font-size="${fontSize}" font-weight="700" fill="${color}">${escapeText(row)}</text>`,
    )
    .join("");
}

export function pill(value: string, x: number, y: number, width: number, color = cyan, size = 43) {
  const h = size * 1.75;
  return rect(x - width / 2, y - h / 2, width, h, h / 2, color) + label(value, x, y, width - 42, size, ink);
}

export function sparkle(x: number, y: number, r: number, color = white) {
  return group(path("M0 -20Q2 -2 16 0Q2 2 0 20Q-2 2 -16 0Q-2 -2 0 -20", color), x, y, r / 20);
}

export function svg(content: string, plain = false, palette: LessonPalette = lessonPalette()) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080">
    <defs>
      <radialGradient id="backdrop" cy="50%" r="65%"><stop stop-color="${palette.center}"/><stop offset="1" stop-color="${palette.background}"/></radialGradient>
      <radialGradient id="glow"><stop stop-color="#ffe3ae" stop-opacity=".55"/><stop offset="1" stop-color="#ffd076" stop-opacity="0"/></radialGradient>
      <linearGradient id="water" x1="0" y1="1" x2=".9" y2=".1"><stop stop-color="#29a9cf"/><stop offset=".36" stop-color="#2275b5"/><stop offset=".7" stop-color="#19588c"/><stop offset="1" stop-color="#54cced"/></linearGradient>
      <linearGradient id="silver" x1="0" y1="0" x2="1" y2=".5"><stop stop-color="#6e9cb7"/><stop offset=".4" stop-color="#d2f8ff"/><stop offset=".54" stop-color="#94c9de"/><stop offset=".8" stop-color="#bce9f9"/><stop offset="1" stop-color="#739fb5"/></linearGradient>
      <linearGradient id="dough" x1=".1" y1="0" x2=".4" y2="1"><stop stop-color="#fff1cd"/><stop offset=".7" stop-color="#ffcd92"/><stop offset="1" stop-color="#db864f"/></linearGradient>
      <linearGradient id="loaf" x1=".1" y1="0" x2=".3" y2="1"><stop stop-color="#ffdc74"/><stop offset=".7" stop-color="#e58939"/><stop offset="1" stop-color="#ae452b"/></linearGradient>
      <pattern id="dots" width="46" height="46" patternUnits="userSpaceOnUse"><circle cx="23" cy="23" r="2.3" fill="${palette.dots}" opacity=".16"/></pattern>
    </defs>
    ${plain ? "" : rect(0, 0, 1080, 1080, 0, "url(#backdrop)") + rect(0, 0, 1080, 1080, 0, "url(#dots)")}
    ${content}
  </svg>`;
}
