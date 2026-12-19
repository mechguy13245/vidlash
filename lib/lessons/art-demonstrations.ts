import { circle, cyan, gold, ink, label, line, mint, outline, path, rect, repeat, white } from "./art-tools";

export function choices(options: string[]) {
  // Show both possible answers at once with identical emphasis.
  return [
    options
      .map((option, i) => {
        const y = 352 + i * 300;
        return (
          rect(94, y - 116, 892, 232, 42, "#1a4261", cyan, 6) +
          circle(226, y, 66, cyan) +
          label(i === 0 ? "A" : "B", 226, y, 108, 68, ink) +
          label(option, 626, y, 596, 66, white, true)
        );
      })
      .join(""),
    label("Your pick?", 540, 923, 738, 70, gold),
  ];
}

export function signs(word: string) {
  return ["Low contrast", "High contrast"].map((caption, index) => {
    const y = 280 + index * 461;
    return (
      rect(115, y - 153, 850, 262, 27, "#ffffff") +
      rect(137, y - 131, 806, 218, 15, "none", "#c4bfb3", 5) +
      label(word, 540, y - 24, 746, 127, index ? "#000000" : "#dedede", true) +
      label(caption, 540, y + 181, 750, 52, index ? mint : white)
    );
  });
}

export function tracks() {
  // Both views depict parallel rails. In projection, width and vertical
  // distance from the horizon vary with the reciprocal of depth.
  const plan =
    label("From above", 540, 104, 680, 51, white) +
    repeat(13, (i) => rect(160 + i * 62, 170, 16, 155, 4, outline)) +
    line("M115 197H965 M115 298H965", cyan, 15);
  const view =
    label("Looking ahead", 540, 430, 720, 51, white) +
    path("M540 565L105 972H975Z", "#18405a") +
    line("M86 565H994", outline, 6) +
    repeat(14, (i) => {
      const zoom = 1 / (1 + i * 0.36);
      const half = 406 * zoom;
      return line(`M${540 - half} ${565 + 385 * zoom}h${2 * half}`, outline, 27 * zoom);
    }) +
    line("M222 972L540 565L858 972", cyan, 11);
  const focus =
    circle(540, 565, 27, ink, gold, 7) +
    circle(540, 565, 8, gold) +
    line("M508 584L398 676H215", gold, 6) +
    label("Vanishing point", 237, 728, 349, 46, gold, true);
  return [plan, view, focus];
}

export function numberLine(points: number[]) {
  const colors = [cyan, gold, mint];
  const axis = line("M96 616H984", white, 9);
  // Keep the marks proportional even for clustered values. Give the labels
  // their own lanes so adjacent points never force overlapping numbers.
  return points.map((value, i) => {
    const x = 130 + (820 * (value - points[0])) / (points[2] - points[0]);
    const cx = 201 + 339 * i;
    const cy = i === 1 ? 840 : 335;
    const color = colors[i];
    return (
      (i === 0 ? axis : "") +
      line(`M${x} 616L${cx} ${cy}`, color, 5) +
      line(`M${x} 589V643`, color, 7) +
      circle(cx, cy, 110, color, ink, 8) +
      label(String(value), cx, cy, 173, 96, ink)
    );
  });
}
