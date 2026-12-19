import {
  arrow,
  circle,
  cyan,
  gold,
  group,
  label,
  line,
  opacity,
  path,
  rect,
  repeat,
  white,
} from "./art-tools";
import type { Cue } from "./media-speech";
import type { MotionShot } from "./motion";
import { clock, progress } from "./motion-clock";
import type { Lesson } from "./types";

const night = "#091a2b";
const center = 510;

// Slow drifting clouds and birds can share rasterized frames. Cue actions
// still advance on every frame, including the map's turn and the eye rays.
function ambient(frame: number, length: number) {
  const steps = Math.max(1, Math.ceil((length - 1) / 3));
  return (2 * Math.PI * Math.round((frame / Math.max(1, length - 1)) * steps)) / steps;
}

function gradient(id: string, stops: string[], horizontal = false) {
  return (
    `<defs><linearGradient id="${id}" x2="${horizontal ? 1 : 0}" y2="${horizontal ? 0 : 1}">` +
    stops.map((color, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${color}"/>`).join("") +
    "</linearGradient></defs>"
  );
}

function fadeEdges() {
  return (
    `<defs><linearGradient id="edges" x2="0" y2="1">
    <stop stop-color="${night}"/><stop offset=".115" stop-color="${night}" stop-opacity="0"/>
    <stop offset=".87" stop-color="${night}" stop-opacity="0"/><stop offset="1" stop-color="${night}"/>
    </linearGradient></defs>` + rect(0, 0, 1080, 1080, 0, "url(#edges)")
  );
}

// A shared valley, seen from the path or along the railway. The tree line
// leaves a clearing at the horizon for the subject of each shot.
function valley(horizon: number, phase: number) {
  const drift = 16 * Math.sin(phase);
  const ridge =
    path(
      "M0 -88L112 -154L172 -106L222 -125L340 -68L394 -82L508 -11L629 -76L701 -57L867 -166L956 -101L1080 -151V18H0Z",
      "#907183",
    ) +
    path(
      "M26 -81L112 -154L172 -106L125 -119L135 -103L95 -125Z M716 -67L867 -166L956 -101L885 -125L890 -109L844 -136L796 -91L802 -108Z",
      "#ffc69e",
    ) +
    path("M0 -79L102 -104L257 -55L342 -63L510 0L746 -65L890 -78L1080 -112V48H0Z", "#46647b") +
    path("M0 -90Q105 -62 196 -62T510 0Q632 -21 751 -27T1080 -91V68H0Z", "#235262");
  const trees = repeat(2, (side) =>
    repeat(22, (i) => {
      const x = center + (side ? 1 : -1) * (92 + i * 23);
      const size = (i + 4) * (0.035 + ((i * 7) % 11) / 220);
      return group(
        path(
          "M0 -95L-16 -52L-8 -56L-25 -27L-12 -32L-34 0H34L12 -32L25 -27L8 -56L16 -52Z",
          i % 3 ? "#15384b" : "#1c4455",
        ),
        x,
        18 + i * 1.4,
        size,
      );
    }),
  );
  return (
    gradient("sky", [night, "#225074", "#ed9080", "#ffda99"]) +
    gradient("land", ["#45756b", "#124050", night]) +
    rect(0, 0, 1080, horizon, 0, "url(#sky)") +
    rect(0, horizon, 1080, 1080 - horizon, 0, "url(#land)") +
    group(
      circle(264, -93, 222, "url(#glow)") +
        circle(264, -93, 67, "#fff2b5") +
        group(
          path(
            "M-60 -150H213Q177 -155 158 -167Q125 -186 91 -170Q65 -185 24 -161Z M741 -171H1120V-199Q1003 -222 949 -193Q905 -201 881 -181Z",
            "#ffbd97",
          ) + line("M149 -137H305 M694 -155H853 M729 -141H771 M51 -194H113", "#ffd298", 5),
          drift,
        ) +
        ridge +
        trees +
        path("M0 14Q152 -1 299 31L510 1L820 30L1080 8V47Q829 66 596 18Q337 88 0 60Z", "#33665e") +
        repeat(3, (i) =>
          group(
            line("M-16 -6Q-4 -8 0 0Q6 -9 17 -8", night, 4),
            726 + i * 45 + drift,
            -138 - i * 23 + Math.sin(phase * 2 + i) * 5,
            1 - i * 0.12,
          ),
        ),
      0,
      horizon,
    )
  );
}

function halo(x: number, y: number, radius: number, color: string, strength: number) {
  return (
    opacity(strength, circle(x, y, radius, "none", color, 8)) +
    opacity(strength * 0.35, circle(x, y, radius + 13 * strength, "none", color, 5))
  );
}

function tower() {
  return (
    line("M-51 19L-72 133 M51 19L72 133 M0 22V126", night, 13) +
    line("M-58 61L62 120 M58 61L-62 120 M-58 61H58", night, 7) +
    line("M-72 133H-83 M72 133H83 M-82 38H82", night, 13) +
    path("M-80 -58H80V12Q80 54 0 54T-80 12Z", "url(#tank)", night, 5) +
    path("M-79 -39Q0 -30 79 -39V-17Q0 -5 -79 -17Z", white) +
    path("M-97 -57L0 -103L97 -57Q0 -44 -97 -57Z", "#ed533b", night, 6) +
    path("M-82 -58L0 -99L-32 -55Z", "#ffb76f") +
    line("M0 -103V-114", night, 7) +
    circle(0, -116, 6, "#ff825c") +
    line("M-55 -2V18", "#ffbf81", 8) +
    line("M-78 17Q0 36 78 17", "#7f2c32", 4)
  );
}

function streetMap(light: number) {
  const roads = "M-309 -103H309 M-309 0H309 M0 -309V309 M-175 -309V309 M203 -309V309 M-309 215H309";
  const fork = "M0 -100L180 -309";
  return (
    rect(-322, -322, 644, 644, 5, "#fffbdf") +
    rect(-309, -309, 618, 618, 0, "#e9dcbf") +
    path("M-309 -309H-176V-77L-309 -50Z M203 -15H309V215H203Z M15 16H187V199H15Z", "#8bcc89") +
    line("M-91 -309V105H-309 M-309 -207H-3 M102 212V308 M203 89H309", "#fff9e6", 17) +
    repeat(6, (i) => rect(-157 + (i % 2) * 81, -188 + Math.floor(i / 2) * 93, 45, 42, 5, "#d9bf9d")) +
    path(
      "M-309 139Q-141 106 -88 211T165 236L309 105V163L212 266Q175 297 124 309H-30Q-80 299 -114 236T-309 190Z",
      "#62bccb",
    ) +
    line(roads, "#fffcef", 25) +
    line(fork, "#fffcef", 27) +
    opacity(light, line(fork, "#f17432", 15)) +
    repeat(4, (i) => group(path("M0 -18L-15 12H15Z", "#388363"), 44 + i * 37, 55 + (i % 2) * 7)) +
    group(label("PARK", 0, 0, 151, 44, "#215947"), 103, 133, 1, 180) +
    opacity(0.09, rect(-308, -309, 616, 201, 0, night) + rect(-308, 108, 616, 201, 0, night)) +
    line("M-308 -108H308 M-308 108H308", "#fffbef", 4)
  );
}

const turn = /\b(?:turn|pivot|rotate|spin)\s+(?:(?:just|only|the|your|this|paper)\s+)*(?:map|sheet|paper)\b/i;
function mapShot(lesson: Lesson, index: number, cues: Cue[], length: number): MotionShot {
  const words = lesson.scenes[index].narration;
  const prior = lesson.scenes
    .slice(0, index)
    .map((s) => s.narration)
    .join(" ");
  const at = clock(cues, length);
  // A prompt to predict the turn must leave the sheet in its initial position.
  const instructs = (sentence: string) =>
    turn.test(sentence) && !/\?|\b(?:not|never|don.t)\b/i.test(sentence);
  const aligned = prior.split(/(?<=[.!?])\s+/).some(instructs);
  const rotating = !aligned && words.split(/(?<=[.!?])\s+/).some(instructs);
  const fixed = /\b(?:fixed|still|stationary|stays? put)\b/i.test(words);
  const find = /\b(?:find|locate|mark|identify|pick out)\b/i.test(words);
  const points = /\b(?:symbol|icon|marker)\b/i;
  const first = at(/\b(?:spot|position|location|you are)\b/i);
  const second = at(points, 0.45);
  const start = at(/\b(?:turn|pivot|rotate|spin)\b/i);
  const finish = Math.max(start + 1, at(/\b(?:points?|aims?)\s+(?:straight|toward|at)|\bin line\b/i, 0.62));
  const towerCue = at(/\b(?:tower|landmark)\b/i);
  const roads = at(/\b(?:roads?|streets?)\b/i);
  const road = "M700 421L831 302";
  const tank = tower();
  return {
    kind: "map",
    background: night,
    heading: aligned
      ? "Check the roads"
      : rotating
        ? "Turn the paper"
        : fixed
          ? "What stays still?"
          : find
            ? "Find both points"
            : "Which way is ahead?",
    draw(frame) {
      const phase = ambient(frame, length);
      const turnBy = aligned ? 1 : rotating ? progress(frame, start, finish - start) : 0;
      const angle = 90 * (1 - turnBy);
      const light = aligned && /\b(?:roads?|streets?)\b/i.test(words) ? progress(frame, roads, 19) : 0;
      const showSpot = find ? progress(frame, first, 9) : 0;
      const showPin = find ? progress(frame, second, 10) : 0;
      const joined = fixed || rotating || aligned || points.test(prior) ? 1 : showPin;
      const fixedLight = fixed ? progress(frame, 0, 15) : 0;
      const real = fixed ? fixedLight : rotating ? 1 : aligned || find ? 0 : progress(frame, towerCue, 14);
      const sight = aligned ? 1 : rotating ? progress(frame, finish, 15) : 0;
      const guide = fixed
        ? progress(frame, at(/\bturns?\b/i, 0.55), 14)
        : rotating
          ? 1 - progress(frame, start, 20)
          : 0;
      const paper =
        streetMap(light) +
        opacity(joined, `<g stroke-dasharray="12 18">${line("M0 -25V-165", night, 10)}</g>`) +
        group(
          halo(0, 0, 65, "#fc703c", showPin) + circle(0, 0, 53, white, night, 6) + group(tank, 0, -3, 0.31),
          0,
          -212,
          1,
          -angle,
        );
      return (
        valley(296, phase) +
        gradient("tank", ["#f17a46", "#ff8850", "#da463a", "#9c2932"], true) +
        path("M499 292H521L858 1080H91Z", "#ce9c66") +
        path("M685 421L827 298H839L712 421Z", "#ce9c66") +
        opacity(light, line(road, "#ff712e", 14)) +
        rect(803, 260, 87, 45, 1, "#dc8c61") +
        rect(803, 260, 55, 45, 1, "#ffdf9f") +
        path("M794 264L830 229H864L899 264Z", night) +
        path("M806 260L830 238L855 260Z", "#d3734d") +
        rect(820, 275, 21, 30, 1, "#603e43") +
        rect(867, 273, 13, 16, 0, "#ffd575") +
        line("M510 302V433", white, 5) +
        opacity(real, circle(center, 180, 193, "url(#glow)")) +
        group(tank, center, 165) +
        fadeEdges() +
        opacity(
          real * (1 - sight),
          line("M399 86H377V118 M621 86H643V118 M399 244H377V212 M621 244H643V212", white, 8),
        ) +
        `<g transform="translate(${center} 699) scale(1 .80) rotate(${angle})">${opacity(0.39, rect(-326, -326, 652, 652, 8, "#020814"))}</g>` +
        `<g transform="translate(${center} 679) scale(1 .80) rotate(${angle})">${paper}</g>` +
        opacity(
          sight,
          arrow(center, 462, center, 314, night, 17) + arrow(center, 462, center, 314, gold, 10),
        ) +
        halo(center, 679, 46, "#127dc3", Math.max(showSpot, fixedLight)) +
        circle(center, 679, 27, "#1063dd", white, 9) +
        circle(center - 5, 673, 7, "#8af4ff") +
        opacity(showSpot, label("You", center + 2, 591, 149, 48, night)) +
        opacity(guide, line("M913 626Q899 376 694 349", gold, 13) + arrow(764, 363, 679, 345, gold, 13))
      );
    },
  };
}

const horizon = 405;
const eyeY = 924;
const distance = 360;
const gauge = 106; // Half the rail separation in plan view.
const tie = 139; // Half the length of a sleeper.

function poles() {
  return (
    repeat(8, (i) => {
      const s = 1 / (1 + (7 - i) * 0.83);
      const next = 1 / (1 + (8 - i) * 0.83);
      const pole =
        line("M0 0V-605M-61 -563H61 M-50 -551L0 -492L50 -551", night, 16) +
        line("M-49 -563V-590M49 -563V-590", "#28364a", 11) +
        line("M-8 -488V-16", "#b6694d", 4);
      const wires = [-49, 49]
        .map((dx) => {
          const x = 443 + dx;
          return line(
            `M${x * s} ${-282 * s}Q${(x * (s + next)) / 2} ${-100 * (s + next)} ${x * next} ${-282 * next}`,
            night,
            5 * s,
          );
        })
        .join("");
      return group(wires + group(pole, 443 * s, 306 * s, s), center, horizon);
    }) + line("M904 123Q1027 139 1110 83 M1002 123Q1063 140 1110 115", night, 5)
  );
}

function projection(pitch: number) {
  // A single projective camera. At pitch 0, sleepers are 90 px apart in
  // plan. At pitch 1, projected width and distance below the horizon vary
  // as 1 / z. z = 1 and 2 denote the two measured sleepers.
  const span = distance + (474 - distance) * pitch;
  const near = (eyeY - distance) * (1 - pitch) + (horizon + span) * pitch;
  const top = Math.max(0, near - span / (pitch || 0.001));
  const scale = (y: number) => (1 + pitch) * (1 + (pitch * (y - near)) / span);
  const position = (z: number) => near + (span * (1 - z)) / (1 - pitch + pitch * z);
  return { scale, position, span, top };
}

function pasture() {
  const fence = repeat(11, (i) => {
    const s = 1 / (1 + (10 - i) * 0.65);
    return group(
      line("M0 -170V0", night, 14) + line("M7 -170V-10", "#ce9363", 4),
      center - 469 * s,
      horizon + 310 * s,
      s,
    );
  });
  const grass = repeat(56, (i) => {
    const depth = 1 + ((i * 13) % 47) / 7;
    const side = i % 2 ? -1 : 1;
    return group(
      path("M-27 0L-9 -3L-21 -26L-2 -9L3 -35L8 -11L24 -25L14 -3L37 -1Z", i % 3 ? "#112f3e" : "#315955"),
      center + (side * (342 + ((i * 43) % 546))) / depth,
      horizon + 380 / depth,
      1.4 / depth,
    );
  });
  return fence + line("M-10 580L447 426 M-10 637L447 434", night, 5) + grass;
}

function railway(pitch: number, phase: number) {
  const { position, scale, top, span } = projection(pitch);
  function strip(left: number, right: number, fill: string) {
    const a = scale(top),
      b = scale(1080);
    return path(
      `M${center + left * a} ${top}H${center + right * a}L${center + right * b} 1080H${center + left * b}Z`,
      fill,
    );
  }
  const ballast =
    strip(-188, 188, "#15283b") +
    strip(-174, 174, "#28384c") +
    strip(-151, 151, "#16283b") +
    repeat(60, (i) => {
      const y = top + (((i * 151) % 1097) / 1097) * (1080 - top);
      const s = scale(y);
      return group(
        path("M-4 2L-2 -2H3L6 2Z", i % 3 ? "#435066" : night),
        center + (i % 2 ? 1 : -1) * (144 + ((i * 43) % 40)) * s,
        y,
        s,
      );
    });
  const wood = `rgb(${Math.round(75 + 56 * pitch)},83,${Math.round(96 - 21 * pitch)})`;
  const highlight = `rgb(${Math.round(104 + 120 * pitch)},${Math.round(113 + 56 * pitch)},125)`;
  const ties = repeat(60, (i) => {
    const z = (61 - i) / 4;
    const y = position(z);
    if (y < -24 || y > 1130) return "";
    const s = scale(y);
    const thickness = Math.max(0.7, Math.min(38, (32 * (span / distance)) / (1 - pitch + pitch * z) ** 2));
    return group(
      rect(-tie * s, 1, 2 * tie * s, thickness + 2 * s, 2 * s, night) +
        rect(-tie * s, -thickness / 2, 2 * tie * s, thickness, 2 * s, wood) +
        line(`M${-tie * s} ${-thickness / 2}h${2 * tie * s}`, highlight, 2 * s) +
        (s < 0.6
          ? ""
          : [-gauge, gauge]
              .map((x) =>
                group(
                  rect(-19, -10, 38, 20, 2, "#263042") +
                    circle(-13, 0, 3, "#a9b9c1") +
                    circle(13, 0, 3, "#a9b9c1"),
                  x * s,
                  0,
                  s,
                ),
              )
              .join("")),
      center,
      y,
    );
  });
  const rails = [-gauge, gauge]
    .map(
      (x) =>
        strip(x - 10, x + 10, "#101b29") +
        strip(x - 7, x + 7, "#6d899c") +
        strip(x - 7, x + 3, "#c4dbe0") +
        strip(x - 7, x - 4, "#ffedc2"),
    )
    .join("");
  return (
    rect(0, 0, 1080, 1080, 0, "#10283c") +
    repeat(12, (i) => line(`M0 ${24 + 90 * i}H1080 M${60 + 90 * i} 0V1080`, "#19344a", 2)) +
    (pitch > 0 ? opacity(pitch, valley(horizon, phase) + poles() + pasture()) : "") +
    ballast +
    ties +
    rails +
    fadeEdges()
  );
}

function eye() {
  return group(
    path("M-87 0Q0 -96 87 0Q0 96 -87 0Z", white, night, 11) +
      circle(0, 0, 42, "#35c2c7", night, 6) +
      circle(0, 0, 23, night) +
      circle(-9, -11, 8, white),
    center,
    eyeY,
  );
}

function measure(offset: number, color: string, width: number, pitch: number) {
  const camera = projection(pitch);
  const y = camera.position(offset);
  const w = camera.scale(y) * width;
  return group(
    line(`M${-w} 0H${w}`, night, 19) +
      line(`M${-w} 0H${w}`, color, 11) +
      circle(-w, 0, 12, color, night, 4) +
      circle(w, 0, 12, color, night, 4),
    center,
    y,
  );
}

// The rays and circular arcs share a vertex. Both angles follow from the
// same width and eye position, even during the transition from rails to ties.
function angle(
  width: number,
  multiple: number,
  color: string,
  travel: number,
  sweep: number,
  radius: number,
) {
  const height = distance * multiple;
  const half = Math.atan2(width, height);
  const point = (a: number) => `${radius * Math.sin(a)} ${-radius * Math.cos(a)}`;
  const arc = `M${point(-half)}A${radius} ${radius} 0 0 1 ${point((2 * sweep - 1) * half)}`;
  const rays = [-width, width]
    .map((x) => {
      const endX = x * (1 - travel),
        endY = -height * (1 - travel);
      return (
        line(`M${x} ${-height}L${endX} ${endY}`, night, 12) +
        line(`M${x} ${-height}L${endX} ${endY}`, color, 7) +
        circle(endX, endY, 10, white)
      );
    })
    .join("");
  return group(
    rays +
      (sweep > 0
        ? opacity(0.34, path(arc + "L0 0Z", color)) + line(arc, night, 16) + line(arc, color, 10)
        : ""),
    center,
    eyeY,
  );
}

const equalGap = /\b(?:same|constant|fixed|parallel|unchanged|equal)\b/i;
const doubled = /\b(?:twice|double|half)\b/i;
const visualAngle = /\b(?:angles?|rays?|light)\b/i;

function railShot(lesson: Lesson, index: number, cues: Cue[], length: number): MotionShot {
  const words = lesson.scenes[index].narration;
  const at = clock(cues, length);
  const half = doubled.test(words) && /\b(?:angle|sleeper|tie|far|distance)\w*\b/i.test(words);
  const ray = visualAngle.test(words) && /\b(?:eye|nearby|light|wide|ray)\w*\b/i.test(words);
  const gap = equalGap.test(words) && /\b(?:gap|distance|apart|between)\b/i.test(words);
  const vanishing = /\bvanishing\b/i.test(words);
  const ending = /\b(?:seem|appear|notice|shrink)\w*\b/i.test(words) && !vanishing;
  const trace = at(/\b(?:slant|inward|converg\w+|toward\w*)\b/i, 0.4);
  const focus = at(/\b(?:dot|vanishing|meet)\b/i, 0.64);
  const halfAt = at(/\bhalf\b/i, 0.42);
  const angleAt = at(/\bangle\b/i, 0.4);
  const lightAt = at(/\b(?:light|ray|straight)\w*\b/i);
  const farAt = at(/\bfar\b/i, 0.16);
  const twiceAt = at(/\b(?:twice|double)\b/i);
  const returnAt = Math.max(halfAt + 20, at(/\b(?:looks?|wide|width)\b/i, 0.75));
  const pointAt = at(/\b(?:eye|view)\w*\b/i, 0.7);
  const head = half
    ? "Twice as far"
    : ray
      ? "What your eye sees"
      : gap
        ? "Look from above"
        : vanishing
          ? "The vanishing point"
          : ending
            ? "Still parallel"
            : "Do the rails meet?";
  return {
    kind: "perspective",
    background: night,
    heading: head,
    draw(frame) {
      const phase = ambient(frame, length);
      if (half || ray) {
        const pitch = half ? progress(frame, returnAt, Math.min(43, length - returnAt - 1)) : 0;
        const width = gauge + (half ? (tie - gauge) * progress(frame, 0, 14) : 0);
        const travel = half ? 1 : progress(frame, lightAt, Math.min(43, angleAt - lightAt));
        const sweep = half ? 1 : progress(frame, angleAt, 19);
        const far = half ? progress(frame, twiceAt, 18) : 0;
        const small = half ? progress(frame + 1, halfAt, 19) : 0;
        const reveal = half ? progress(frame, farAt, Math.min(37, halfAt - farAt)) : 0;
        const showNear = half ? 1 : progress(frame, at(/\b(?:near|wide)\w*\b/i, 0.64), 12);
        const diagram =
          angle(width, 1, gold, travel, sweep, 179) +
          opacity(far, angle(tie, 2, cyan, reveal, small, 244)) +
          opacity(
            showNear,
            half
              ? label("Near", 213, 564, 241, 47, gold)
              : line("M349 751H447", gold, 5) + label("Wide angle", 205, 748, 253, 47, gold, true),
          ) +
          opacity(far, label("Twice as far", 215, 204, 267, 42, cyan, true)) +
          (small
            ? opacity(
                small,
                line("M560 682H689", cyan, 5) + label("About half", 816, 681, 241, 47, cyan, true),
              )
            : "") +
          eye();
        return (
          railway(pitch, phase) +
          measure(1, gold, width, pitch) +
          opacity(far, measure(2, cyan, tie, pitch)) +
          opacity(1 - progress(pitch, 0, 0.16), diagram)
        );
      }
      if (gap) {
        const pitch = 1 - progress(frame, 0, Math.min(36, length * 0.25));
        const near = progress(frame, at(/\b(?:gap|between)\b/i, 0.1), 15);
        const far = progress(frame, at(equalGap, 0.3), 15);
        return (
          railway(pitch, phase) +
          opacity(near, measure(1, gold, gauge, pitch)) +
          opacity(far, measure(2, gold, gauge, pitch)) +
          opacity(
            far,
            label("Same gap", 186, 382, 224, 47, gold, true) + line("M367 204H322V564H367", gold, 7),
          ) +
          opacity(progress(frame, pointAt, 20), eye())
        );
      }
      const meet = progress(frame, trace, 42);
      const dot = progress(frame, focus, 14);
      const level = vanishing ? progress(frame, at(/\b(?:horizon|height)\b/i, 0.56), 15) : 0;
      const widths =
        vanishing || ending
          ? [1, 2, 4, 8, 16]
              .map((depth, i) =>
                opacity(
                  (1 - dot) * progress(frame, i * 11 - (vanishing ? 25 : 1), 11),
                  measure(depth, i % 2 ? cyan : gold, tie, 1),
                ),
              )
              .join("")
          : "";
      const course = [-1, 1]
        .map((sign) => {
          const dx = projection(1).scale(1080) * gauge * sign;
          return line(
            `M${center + dx} 1080L${center + dx * (1 - meet)} ${1080 - (1080 - horizon) * meet}`,
            "url(#rail-glint)",
            10,
          );
        })
        .join("");
      return (
        railway(1, phase) +
        widths +
        gradient("rail-glint", [gold, gold, gold, gold, gold, night]) +
        opacity(meet, course) +
        opacity(level, line("M83 405H938", white, 5) + label("Eye level", 213, 350, 263, 45, white)) +
        opacity(
          dot,
          halo(center, horizon, 38 + 5 * Math.sin(phase * 3), gold, 1) +
            circle(center, horizon, 16, white, night, 6),
        )
      );
    },
  };
}

export function atlas(lesson: Lesson, index: number, cues: Cue[], length: number): MotionShot | undefined {
  const scene = lesson.scenes[index];
  if (!scene || !/^(?:perspective|flow|compare|core)\|/.test(scene.visual)) return;
  if (scene.visual === "perspective|tracks") return railShot(lesson, index, cues, length);
  const spoken = lesson.scenes.map((s) => s.narration).join(" ");
  const local = scene.narration + " " + scene.visual;
  if (
    /\b(?:map|tower|paper|symbol|roads?|landmark)\b/i.test(local) &&
    /\bmap\b/i.test(spoken) &&
    /\bwater tower\b/i.test(spoken) &&
    /\b(?:ahead|in front)\b/i.test(spoken)
  ) {
    return mapShot(lesson, index, cues, length);
  }
  if (
    /\b(?:rails?|railroad|railway|tracks?|sleepers?|vanishing|nearby stretch)\b/i.test(local) &&
    (lesson.scenes.some((s) => s.visual === "perspective|tracks") ||
      (/\b(?:rails?|railway|railroad|train tracks?)\b/i.test(spoken) &&
        /\b(?:vanishing point|perspective|horizon)\b/i.test(spoken)))
  ) {
    return railShot(lesson, index, cues, length);
  }
}
