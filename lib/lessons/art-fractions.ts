import { coral, ink, label, line, mint, pill, rect, repeat, white } from "./art-tools";
import { fractionScale } from "./fractions";
import { lessonPalette, type LessonPalette } from "./visual-themes";

const left = 90, width = 900, height = 140;
const top = 248, bottom = 548;
const phases = ["whole", "parts", "original", "top", "bottom", "align", "common", "compare", "difference"];

type Bar = {
  n: number;
  d: number;
  units: number;
  y: number;
  fill: string;
  text: string;
};

// Subdivision changes only the internal cuts. Keep the extent and position
// of each shaded region identical throughout the explanation.
function strip(bar: Bar, parts: number, palette: LessonPalette, whole = false) {
  const { n, d, fill, y } = bar;
  return rect(left - 7, y - 7, width + 14, height + 14, 10, ink, palette.light ? palette.rule : "#8bacbc", 4) +
    rect(left, y, width, height, 0, palette.light ? palette.background : "#385777") +
    rect(left, y, whole ? width : width * n / d, height, 0, fill) +
    repeat(parts - 1, i => {
      const x = left + width * (i + 1) / parts;
      return line(`M${x} ${y}v${height}`, ink, Math.min(7, width / (parts * 6)));
    });
}

function ratio(n: number, d: number, x: number, y: number, color: string) {
  const span = d >= 100 ? 128 : 96;
  return label(String(n), x, y - 34, 113, 58, color) +
    rect(x - span / 2, y - 3, span, 6, 3, color) +
    label(String(d), x, y + 34, 113, 58, color);
}

function row(bar: Bar, phase: "whole" | "parts" | "split" | "common", denominator: number, palette: LessonPalette, dense = false) {
  const { n, d, units, text } = bar;
  const neutral = palette.text;
  const y = bar.y === top ? 156 : 782;
  if (phase === "whole") {
    return strip(bar, 1, palette, true) + label("1 whole", 540, y, 680, 82, text);
  }
  if (phase === "parts") {
    return strip(bar, d, palette) + ratio(n, d, 182, y, text) +
      label(n + " of " + d + " shaded", 646, y, 625, 60, neutral);
  }
  const factor = denominator / d;
  const expression = phase === "split"
    ? ratio(n, d, 185, y, text) + label("×", 335, y, 96, 77, neutral) +
      ratio(factor, factor, 500, y, neutral) + label("=", 675, y, 96, 75, neutral) +
      ratio(units, denominator, 873, y, text)
    : ratio(n, d, 310, y, text) + label("=", 540, y, 96, 75, neutral) +
      ratio(units, denominator, 770, y, text);
  // Dense split steps add just the arithmetic over the original bars.
  if (dense && phase === "split") return expression;
  return strip(bar, dense ? d : denominator, palette) + expression;
}

function comparison(a: Bar, b: Bar, sign: string, palette: LessonPalette, denominator?: number) {
  const first = denominator ? a.units + "/" + denominator : a.n + "/" + a.d;
  const second = denominator ? b.units + "/" + denominator : b.n + "/" + b.d;
  return rect(107, 874, 866, 138, 69, palette.light ? palette.center : ink, palette.light ? palette.rule : "#486e89", 4) +
    label(first, 320, 942, 286, 82, a.text) + label(sign, 540, 942, 105, 85, palette.light ? palette.text : mint) +
    label(second, 760, 942, 286, 82, b.text);
}

function guide(x: number, palette: LessonPalette) {
  return `<path d="M${x} ${top + height + 12}V${bottom - 12}" stroke="${palette.text}" stroke-width="5" stroke-dasharray="14 10"/>`;
}

/** Both nonnegative fractions must fit inside the same unit interval. */
export function fractionDiagram(parts: string[], palette: LessonPalette = lessonPalette()) {
  const phase = parts[4];
  if (parts.length !== 5 || !phases.includes(phase) ||
      !parts.slice(0, 4).every(p => /^(0|[1-9]\d?)$/.test(p))) return;
  const [n, d, m, e] = parts.slice(0, 4).map(Number);
  if (!d || !e || n > d || m > e) return;
  const { common: denominator, dense } = fractionScale(d, e);
  // Preserve older diagrams up through 60 divisions. Only extend the
  // renderer for inputs in the calculator's supported denominator range.
  if (dense && (d > 20 || e > 20)) return;
  const a: Bar = { n, d, units: n * denominator / d, y: top, fill: palette.fills[0], text: palette.accents[0] };
  const b: Bar = { n: m, d: e, units: m * denominator / e, y: bottom, fill: palette.fills[1], text: palette.accents[1] };
  const originalA = row(a, "parts", denominator, palette);
  const originalB = row(b, "parts", denominator, palette);

  if (phase === "whole") {
    return [
      row(a, "whole", denominator, palette), row(b, "whole", denominator, palette),
      guide(left, palette) + guide(left + width, palette) + comparison(a, b, "?", palette),
    ];
  }
  if (phase === "parts" || phase === "original") {
    return [originalA, originalB, pill(d === e ? "Equal piece sizes" : "Different piece sizes", 540, 941, 670, palette.light ? palette.center : white, 51)];
  }
  // For split steps reveal the extra cuts only after showing the old cuts.
  // Replace the current strip in place, leaving the other row untouched.
  const commonA = row(a, "common", denominator, palette, dense);
  const commonB = row(b, "common", denominator, palette, dense);
  if (phase === "top" || phase === "bottom") {
    const focus = phase === "top" ? a : b;
    const factor = denominator / focus.d;
    const hint = dense ? "Multiply both by " + factor : factor === 1 ? "No split needed" : "Each piece splits into " + factor;
    return [
      strip(focus, focus.d, palette) + (phase === "top" ? originalB : commonA),
      row(focus, "split", denominator, palette, dense),
      pill(hint, 540, 941, 769, focus.fill, 50),
    ];
  }
  if (phase === "common" || phase === "align") {
    return [commonA, commonB, pill(dense ? "Same denominator" : "Equal piece sizes", 540, 941, 610, palette.light ? palette.center : white, 49)];
  }

  // Compare exact integer counts, including ties and reversed order.
  const sign = a.units === b.units ? "=" : a.units > b.units ? ">" : "<";
  const lesser = Math.min(a.units, b.units);
  const difference = Math.abs(a.units - b.units);
  const start = left + width * lesser / denominator;
  const end = left + width * (lesser + difference) / denominator;
  const guides = guide(start, palette) + (difference ? guide(end, palette) : "");
  if (phase === "compare") {
    return [commonA + commonB, guides, comparison(a, b, sign, palette, denominator)];
  }
  const y = a.units > b.units ? top : bottom;
  const highlight = difference
    ? rect(start, y, end - start, height, 0, "none", palette.light ? palette.accents[2] : coral, 8) +
      pill("Gap = " + difference + "/" + denominator, 540, 468, 432, palette.light ? palette.fills[2] : coral, 50)
    : pill("Same amount", 540, 468, 459, palette.light ? palette.fills[3] : mint, 50);
  return [commonA + commonB, guides + highlight, comparison(a, b, sign, palette)];
}
