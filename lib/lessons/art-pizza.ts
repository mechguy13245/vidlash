import { circle, gold, group, ink, label, line, path, pill, repeat, white } from "./art-tools";

import { lessonPalette, type LessonPalette } from "./visual-themes";

const x = 540, y = 466;

// Orient a wedge around twelve o'clock, then rotate it into its slot.
// The dark, constant-width cuts remain visible even with twelve slices.
function sector(radius: number, angle: number) {
  const dx = radius * Math.sin(angle * Math.PI / 360);
  const dy = -radius * Math.cos(angle * Math.PI / 360);
  return `M0 0L${-dx} ${dy}A${radius} ${radius} 0 0 1 ${dx} ${dy}Z`;
}

function slice(angle: number) {
  const crust = sector(368, angle);
  const pepperoni = circle(0, 0, 40, "#db4935", "#aa332b", 4) +
    line("M-24 -10Q-21 -21 -9 -24", "#ff9279", 6) + circle(9, 16, 5, "#ff9175");
  const basil = path("M0 21Q-32 -9 5 -32Q30 -1 0 21", "#45945e") +
    line("M0 18L4 -15", "#91d378", 5);
  const toppings = Math.max(1, Math.floor(angle / 34));
  return path(crust, "url(#loaf)") + path(sector(327, angle), "#d64a29") +
    path(sector(311, angle), gold) +
    repeat(toppings, i => group(
      group(pepperoni, 0, -227) + group(basil, 0, -130, .93, 28) +
      circle(-36, -280, 10, "#ffe595") + circle(27, -159, 7, "#ee952f") +
      line("M-32 -348L-8 -350", "#ffd28e", 10) + circle(33, -344, 6, "#b65425"),
      0, 0, 1, angle * ((i + .5) / toppings - .5),
    )) + line(crust, ink, 13);
}

/** The three quantities in the equation and the wedge geometry share one source. */
export function pizzaDiagram(parts: string[], palette: LessonPalette = lessonPalette()) {
  const [start, eaten, phase] = parts;
  if (parts.length !== 3 || !/^(?:[2-9]|1[0-2])$/.test(start) || !/^(?:\d|1[0-2])$/.test(eaten) ||
      !["whole", "remove", "count", "check", "all"].includes(phase)) return;
  const total = Number(start), removed = Number(eaten), left = total - removed;
  if (left < 0) return;
  const plate = palette.light ? palette.background : "#254963";
  const dish = circle(x, y + 9, 414, ink) +
    circle(x, y, 410, palette.light ? palette.fills[2] : "#a9d8e0", white, 9) +
    circle(x, y, 386, plate, palette.light ? palette.rule : "#699db1", 6);
  const accent = palette.accents[0];
  const angle = 360 / total;
  const wedge = slice(angle);
  const at = (i: number, content: string) => group(content, x, y, 1, angle * (i + .5));
  const number = (i: number) => {
    const radians = angle * (i + .5) * Math.PI / 180;
    const cx = x + 227 * Math.sin(radians), cy = y - 227 * Math.cos(radians);
    return circle(cx, cy, 47, ink, white, 5) + label(String(i + 1), cx, cy, 78, 63);
  };
  const whole = phase === "whole";
  const subtract = phase === "remove" || phase === "all";
  const initial = whole || subtract ? total : left;
  const layers = [dish + repeat(initial, i => at(i, wedge))];
  if (subtract) {
    // Erase only the last wedge. No ghost outlines to count by mistake.
    for (let i = total - 1; i >= left; i--)
      layers.push(at(i, path(sector(378, angle), plate, plate, 3)));
  }
  if (phase !== "remove") {
    const count = whole ? total : left;
    if (phase === "check") layers[0] += repeat(count, number);
    else for (let i = 0; i < count; i++) layers.push(number(i));
  }
  if (phase === "check" || phase === "all")
    layers.push(pill(`${total} − ${removed} = ${left}`, 540, 965, 626, palette.fills[0], 76));
  else if (phase === "remove") layers.push(label(`${total} − ${removed} = ?`, 540, 965, 744, 79, accent));
  else layers.push(label(String(whole ? total : left), 540, 965, 198, 98, accent));
  return layers;
}
