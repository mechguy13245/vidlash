import { coral, cyan, gold, ink, label, line, mint, pill, rect, repeat, white } from "./art-tools";
import { fractionScale } from "./fractions";

const left = 90, width = 900, height = 140;
const top = 248, bottom = 548;
const phases = ["whole", "parts", "original", "top", "bottom", "align", "common", "compare", "difference"];

type Bar = {
  n: number;
  d: number;
  units: number;
  y: number;
  color: string;
};

// Subdivision changes only the internal cuts. Keep the extent and position
// of each shaded region identical throughout the explanation.
function strip(bar: Bar, parts: number, whole = false) {
  const { n, d, color, y } = bar;
  return rect(left - 7, y - 7, width + 14, height + 14, 10, ink, "#8bacbc", 4) +
    rect(left, y, width, height, 0, "#385777") +
    rect(left, y, whole ? width : width * n / d, height, 0, color) +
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

function row(bar: Bar, phase: "whole" | "parts" | "split" | "common", denominator: number, dense = false) {
  const { n, d, units, color } = bar;
  const y = bar.y === top ? 156 : 782;
  if (phase === "whole") {
    return strip(bar, 1, true) + label("1 whole", 540, y, 680, 82, color);
  }
  if (phase === "parts") {
    return strip(bar, d) + ratio(n, d, 182, y, color) +
      label(n + " of " + d + " shaded", 646, y, 625, 60, white);
  }
  const factor = denominator / d;
  const expression = phase === "split"
    ? ratio(n, d, 185, y, color) + label("×", 335, y, 96, 77, white) +
      ratio(factor, factor, 500, y, white) + label("=", 675, y, 96, 75, white) +
      ratio(units, denominator, 873, y, color)
    : ratio(n, d, 310, y, color) + label("=", 540, y, 96, 75, white) +
      ratio(units, denominator, 770, y, color);
  // Dense split steps add just the arithmetic over the original bars.
  if (dense && phase === "split") return expression;
  return strip(bar, dense ? d : denominator) + expression;
}

function comparison(a: Bar, b: Bar, sign: string, denominator?: number) {
  const first = denominator ? a.units + "/" + denominator : a.n + "/" + a.d;
  const second = denominator ? b.units + "/" + denominator : b.n + "/" + b.d;
  return rect(107, 874, 866, 138, 69, ink, "#486e89", 4) +
    label(first, 320, 942, 286, 82, a.color) + label(sign, 540, 942, 105, 85, mint) +
    label(second, 760, 942, 286, 82, b.color);
}

function guide(x: number) {
  return `<path d="M${x} ${top + height + 12}V${bottom - 12}" stroke="${white}" stroke-width="5" stroke-dasharray="14 10"/>`;
}

/** Both nonnegative fractions must fit inside the same unit interval. */
export function fractionDiagram(parts: string[]) {
  const phase = parts[4];
  if (parts.length !== 5 || !phases.includes(phase) ||
      !parts.slice(0, 4).every(p => /^(0|[1-9]\d?)$/.test(p))) return;
  const [n, d, m, e] = parts.slice(0, 4).map(Number);
  if (!d || !e || n > d || m > e) return;
  const { common: denominator, dense } = fractionScale(d, e);
  // Preserve older diagrams up through 60 divisions. Only extend the
  // renderer for inputs in the calculator's supported denominator range.
  if (dense && (d > 20 || e > 20)) return;
  const a: Bar = { n, d, units: n * denominator / d, y: top, color: gold };
  const b: Bar = { n: m, d: e, units: m * denominator / e, y: bottom, color: cyan };
  const originalA = row(a, "parts", denominator);
  const originalB = row(b, "parts", denominator);

  if (phase === "whole") {
    return [
      row(a, "whole", denominator), row(b, "whole", denominator),
      guide(left) + guide(left + width) + comparison(a, b, "?"),
    ];
  }
  if (phase === "parts" || phase === "original") {
    return [originalA, originalB, pill(d === e ? "Equal piece sizes" : "Different piece sizes", 540, 941, 670, white, 51)];
  }
  // For split steps reveal the extra cuts only after showing the old cuts.
  // Replace the current strip in place, leaving the other row untouched.
  const commonA = row(a, "common", denominator, dense);
  const commonB = row(b, "common", denominator, dense);
  if (phase === "top" || phase === "bottom") {
    const focus = phase === "top" ? a : b;
    const factor = denominator / focus.d;
    const hint = dense ? "Multiply both by " + factor : factor === 1 ? "No split needed" : "Each piece splits into " + factor;
    return [
      strip(focus, focus.d) + (phase === "top" ? originalB : commonA),
      row(focus, "split", denominator, dense),
      pill(hint, 540, 941, 769, focus.color, 50),
    ];
  }
  if (phase === "common" || phase === "align") {
    return [commonA, commonB, pill(dense ? "Same denominator" : "Equal piece sizes", 540, 941, 610, white, 49)];
  }

  // Compare exact integer counts, including ties and reversed order.
  const sign = a.units === b.units ? "=" : a.units > b.units ? ">" : "<";
  const lesser = Math.min(a.units, b.units);
  const difference = Math.abs(a.units - b.units);
  const start = left + width * lesser / denominator;
  const end = left + width * (lesser + difference) / denominator;
  const guides = guide(start) + (difference ? guide(end) : "");
  if (phase === "compare") {
    return [commonA + commonB, guides, comparison(a, b, sign, denominator)];
  }
  const y = a.units > b.units ? top : bottom;
  const highlight = difference
    ? rect(start, y, end - start, height, 0, "none", coral, 8) +
      pill("Gap = " + difference + "/" + denominator, 540, 468, 432, coral, 50)
    : pill("Same amount", 540, 468, 459, mint, 50);
  return [commonA + commonB, guides + highlight, comparison(a, b, sign)];
}
