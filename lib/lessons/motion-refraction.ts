import {
  circle,
  coral,
  cyan,
  gold,
  group,
  ink,
  label,
  line,
  mint,
  opacity,
  path,
  rect,
  repeat,
  sparkle,
  white,
} from "./art-tools";
import type { Cue } from "./media-speech";
import type { MotionShot } from "./motion";
import { clock, progress } from "./motion-clock";
import type { Lesson } from "./types";

const night = "#10223c";
const surface = 450;
const tip = { x: 388, y: 930 };
const depth = tip.y - surface;

// Measure angles from the vertical. The same two paths work in reverse for
// incident light. Back-project both emerging rays to locate the virtual tip.
function ray(x: number) {
  const waterAngle = Math.atan2(x - tip.x, depth);
  const slope = Math.tan(Math.asin(1.33 * Math.sin(waterAngle)));
  const air = { x: x + slope * 240, y: surface - 240 };
  const wet = 1.33 * Math.hypot(x - tip.x, depth);
  return { x, slope, air, fraction: wet / (wet + Math.hypot(air.x - x, 240)) };
}
const left = ray(625),
  right = ray(675);
const imageDepth = (right.x - left.x) / (right.slope - left.slope);
const imageX = left.x - left.slope * imageDepth;

function shaft(straw: boolean) {
  const shape = straw
    ? rect(-39, 0, 78, 900, 9, white, ink, 7) +
      repeat(10, (i) => path(`M-36 ${23 + 89 * i}l72 29v39l-72 -29Z`, coral)) +
      opacity(0.25, line("M26 8V891", "#8d3042", 16)) +
      opacity(0.5, line("M-25 9V882", white, 9)) +
      '<ellipse rx="39" ry="15" fill="#a53249" stroke="#ffe1d1" stroke-width="9"/>'
    : rect(-46, 0, 92, 134, 24, coral, ink, 7) +
      rect(-46, 103, 92, 682, 4, gold, ink, 7) +
      rect(17, 106, 25, 675, 0, "#f49634") +
      line("M-29 115V779", "#fff0aa", 13) +
      rect(-49, 67, 98, 64, 8, "url(#silver)", ink, 7) +
      line("M-40 86H40M-40 111H40", "#597997", 5) +
      path("M-46 785Q-22 760 0 785Q22 760 46 785L0 900Z", "#ffdbad", ink, 6) +
      path("M-17 858H17L0 900Z", ink);
  // A 7:24:25 triangle puts the tip of this 900-unit object at (388,930).
  return group(shape, 136, 66, 1, (-Math.atan2(7, 24) * 180) / Math.PI);
}

function beam(r: ReturnType<typeof ray>, time: number, entering: boolean, trace: number) {
  const t = entering ? 1 - time : time;
  const underwater = t < r.fraction;
  const a = underwater ? tip : { x: r.x, y: surface };
  const b = underwater ? { x: r.x, y: surface } : r.air;
  const part = underwater ? t / r.fraction : (t - r.fraction) / (1 - r.fraction);
  const x = a.x + (b.x - a.x) * part,
    y = a.y + (b.y - a.y) * part;
  const d = `M${tip.x} ${tip.y}L${r.x} ${surface}L${r.air.x} ${r.air.y}`;
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  return (
    opacity(0.2, line(d, gold, 23)) +
    line(d, gold, 7) +
    circle(x, y, 79, "url(#glow)") +
    group(path("M-15 -12L14 0L-15 12Z", white, white, 5), x, y, 1, angle + (entering ? 180 : 0)) +
    (trace
      ? `<g stroke-dasharray="13 17">${line(
          `M${r.x} ${surface}l${(imageX - r.x) * trace} ${imageDepth * trace}`,
          mint,
          6,
        )}</g>`
      : "")
  );
}

export function refraction(
  lesson: Lesson,
  index: number,
  cues: Cue[],
  length: number,
): MotionShot | undefined {
  const scene = lesson.scenes[index];
  if (!scene || (scene.visual && !/^(?:compare|core|flow)\|/.test(scene.visual))) return;
  const text = scene.narration;
  const topic = lesson.scenes.map((s) => s.narration).join(" ");
  const hasObject = /\b(?:pencil|straw)\b/i.test(topic);
  const lightOnly =
    !hasObject &&
    lesson.mode === "notes" &&
    /\b(?:light|rays?) (?:bend\w*|refract\w*)\b/i.test(topic) &&
    /\b(?:air|slows?|slower)\b/i.test(topic);
  if (
    (!hasObject && !lightOnly) ||
    !/\b(?:water|underwater)\b/i.test(topic) ||
    !/\b(?:light|rays?)\b/i.test(topic) ||
    !/\b(?:refract\w*|bends?|bending|bent)\b/i.test(topic) ||
    (!/\b(?:pencil|straw|rays?|refraction|underwater|tip|light)\b/i.test(text) &&
      !(lightOnly && /\b(?:slows?|slower)\b/i.test(text))) ||
    /\b(?:guess|predict|choose|which|will)\b.*\?/i.test(text)
  )
    return;
  const straw = /\bstraw\b/i.test(topic);
  const entering =
    (lightOnly && !/water (?:in)?to air/i.test(topic)) || /\bair\s+(?:in)?to\s+(?:the )?water\b/i.test(text);
  const backward = /\b(?:backward\w*|apparent|higher|closer to the surface)\b/i.test(text);
  const lift = /\blift\b/i.test(text);
  const dip = /\b(?:dip|rest)\b/i.test(text);
  const speed = /\b(?:slow\w*|faster)\b/i.test(text);
  const rays = lightOnly || (!lift && !dip && /\b(?:light|rays?|refraction)\b/i.test(text));
  const at = clock(cues, length);
  const start = Math.min(at(/light|ray|tip/i), length * 0.25);
  const reveal = Math.min(at(/straight|backward|higher|closer/i, 0.46), length * 0.65);
  const normal = !speed && !backward && (lightOnly || /direction|refraction/i.test(text));
  const rod = hasObject ? shaft(straw) : "";
  const heading =
    lightOnly && speed
      ? "Slower in water"
      : rays
        ? "Where light bends"
        : `Is the ${straw ? "straw" : "pencil"} bent?`;
  return {
    kind: "refraction",
    background: night,
    heading: lesson.mode === "notes" ? heading : scene.heading,
    draw(frame) {
      // Track the object as it enters/leaves the water. The affine transform
      // fixes every point on the surface and maps the real tip to its image.
      const liftBy = lift ? progress(frame, at(/lift/i, 0.35), length * 0.36) : 0;
      const level = surface + 525 * (liftBy + (dip ? 1 - progress(frame, 0, length * 0.53) : 0));
      const show = progress(frame, reveal, length * 0.25);
      const trace = backward ? show : 0;
      const apparent = rays ? trace : dip || lift ? 1 : 1 - show;
      const t = Math.max(0, Math.min(1, (frame - start) / (length * 0.69)));
      const image = `<g transform="translate(0 ${level}) matrix(1 0 ${(imageX - tip.x) / depth} ${imageDepth / depth} 0 0) translate(0 ${-level})">${rod}</g>`;
      const eye =
        path("M-108 0Q0 -121 108 0Q0 121 -108 0Z", white, ink, 8) +
        circle(-13, 7, 47, cyan, ink, 7) +
        circle(-21, 14, 25, ink) +
        circle(-9, 1, 10, white);
      return (
        rect(0, 0, 1080, 1080, 0, night) +
        circle(532, 441, 419, "#173454") +
        rect(0, level, 1080, 1080 - level, 0, "url(#water)") +
        opacity(
          0.22,
          repeat(6, (i) =>
            circle(
              84 + ((i * 179) % 910),
              level + 126 + ((i * 173) % 452) - (frame / length) * 90,
              7 + i * 2,
              "none",
              cyan,
              4,
            ),
          ),
        ) +
        `<defs><clipPath id="dry">${rect(0, 0, 1080, level, 0, white)}</clipPath><clipPath id="wet">${rect(0, level, 1080, 1080 - level, 0, white)}</clipPath></defs>` +
        `<g clip-path="url(#dry)">${rod}</g><g clip-path="url(#wet)">${opacity(1 - apparent * (backward ? 0.62 : 1), rod)}${opacity(apparent, image)}</g>` +
        line(`M0 ${level}H1080`, cyan, 11) +
        line(`M35 ${level}h104m43 0h165m46 0h33m102 0h290m64 0h133`, white, 5) +
        (normal ? '<g stroke-dasharray="12 17">' + line(`M${right.x} 160V798`, cyan, 5) + "</g>" : "") +
        (hasObject ? sparkle(340, level, 23) : "") +
        (rays
          ? beam(right, t, entering, trace) +
            (entering || normal ? "" : beam(left, t, false, trace)) +
            (entering
              ? circle(right.air.x, right.air.y, 118, "url(#glow)") +
                sparkle(right.air.x, right.air.y, 63, gold)
              : group(eye, (left.air.x + right.air.x) / 2, 195, 1, 17)) +
            label("Air", 898, 367, 180, 47) +
            label("Water", 896, 536, 212, 47) +
            (speed
              ? opacity(
                  progress(frame, at(/slow|fast/i, 0.25), length * 0.18),
                  label("Faster", 518, 231, 206, 51, mint) + label("Slower", 800, 708, 240, 51, white),
                )
              : "")
          : "") +
        (trace
          ? opacity(
              trace,
              circle(imageX, surface + imageDepth, 14, mint, ink, 4) +
                label("Apparent tip", 744, 784, 332, 45, mint) +
                circle(tip.x, tip.y, 14, gold, ink, 4) +
                label("Actual tip", 603, 932, 280, 45, gold),
            )
          : "")
      );
    },
  };
}
