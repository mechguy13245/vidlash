import { arrow, circle, coral, cyan, gold, group, ink, label, line, mint, opacity, path, pill, rect, repeat, sparkle, white } from "./art-tools";

const shadow = "#9ecce3";
const deep = "#07172e";

export function stars() {
  return repeat(68, i => opacity(.3 + .14 * (i % 5), circle((i * 199 + 41) % 1080, (i * 71 + 27) % 1080, 2 + i % 3, white))) +
    sparkle(108, 146, 20, cyan) + sparkle(881, 118, 15, white) + sparkle(945, 420, 20, gold) + sparkle(165, 827, 14, mint);
}

// Reuse the same globe for the horizon, the cabin window and the wide view.
export function earth(x: number, y: number, radius: number) {
  const land = "#67d9b0";
  return group(
    '<defs><clipPath id="planet"><circle r="250"/></clipPath></defs>' +
    opacity(.18, circle(0, 0, 264, cyan)) + circle(0, 0, 250, "url(#water)", cyan, 6) +
    '<g clip-path="url(#planet)">' +
    path("M-260 -145L-193 -210L-62 -260L-83 -212L-59 -195L-101 -160L-56 -138L-45 -111L-77 -84L-92 -47L-118 -37L-137 -8L-98 35L-147 16L-181 -55L-245 -90Z", land) +
    path("M-112 33L-68 23L-12 52L20 83L-33 128L-51 175L-95 222L-94 139L-132 86Z", land) +
    path("M-7 -263L44 -215L1 -186L-43 -201Z M162 -232L105 -167L71 -171L85 -139L49 -104L97 -76L153 -109L190 -57L226 -99L272 -65V-220Z", land) +
    path("M82 -52L134 -44L182 -10L216 13L168 67L160 113L114 153L97 74L57 54L29 9L47 -28Z", land) +
    opacity(.22, path("M-228 106Q68 267 220 -140L312 -44L177 255L-113 277Z", deep)) +
    opacity(.83, line("M-161 -167Q-118 -208 -32 -211M-13 -211H15M70 -203Q112 -191 145 -163M-211 -78Q-151 -121 -72 -112M-14 -72Q43 -93 125 -75M-201 94Q-162 121 -119 125M13 156Q114 155 166 103", white, 8)) +
    "</g>", x, y, radius / 250,
  );
}

export function station(x: number, y: number, scale = 1) {
  const wing = rect(-125, -48, 250, 96, 6, "#315884", gold, 6) +
    repeat(7, i => line(`M${(i - 3) * 31} -46V46`, shadow, 3)) +
    line("M-124 0H124", gold, 4);
  return group(
    line("M-270 0H270", shadow, 22) + group(wing, -215) + group(wing, 215) +
    rect(-49, -95, 98, 190, 22, shadow, ink, 6) +
    rect(-100, -51, 200, 102, 28, white, ink, 7) +
    line("M-66 -41V41M66 -41V41", coral, 14) +
    circle(0, 0, 37, ink) + circle(0, 0, 26, "#26658e", cyan, 5) +
    line("M-14 -5Q-10 -16 4 -15", white, 6), x, y, scale,
  );
}

// The boots stay clear of the floor. The astronaut and loose object are
// stationary relative to the cabin when released with its orbital velocity.
export function astronaut(x: number, y: number, scale: number, angle: number) {
  const limb = (d: string) => line(d, ink, 64) + line(d, shadow, 52) + line(d, white, 37);
  const suit =
    rect(-92, -80, 176, 182, 28, shadow, ink, 8) +
    limb("M-37 78L-79 142L-61 208M32 78L64 139L108 174") +
    group(rect(-33, -22, 86, 49, 19, white, ink, 7) + line("M-24 21H46", coral, 10), -59, 210, 1, -8) +
    group(rect(-33, -22, 86, 49, 19, white, ink, 7) + line("M-24 21H46", coral, 10), 108, 174, 1, -34) +
    limb("M-52 -25L-128 -1L-176 -39M53 -26L118 3L177 -42") +
    line("M-147 -38L-171 -9M148 -42L171 -12", coral, 14) +
    rect(-69, -59, 138, 162, 35, white, ink, 7) +
    rect(-47, -13, 95, 64, 12, ink) + rect(-36, -3, 70, 18, 4, cyan) +
    circle(-25, 32, 7, coral) + circle(-4, 32, 7, gold) + line("M16 32H32", white, 6) +
    line("M-62 73H64", shadow, 14) + rect(-20, 61, 40, 25, 5, coral) +
    rect(-114, -154, 228, 74, 24, shadow, ink, 7) +
    circle(0, -132, 99, white, ink, 8) +
    rect(-86, -181, 172, 128, 55, deep, gold, 10) +
    path("M-72 -90Q6 -125 73 -107Q68 -66 29 -64H-29Q-57 -65 -72 -90Z", "#215480") +
    line("M-64 -136Q-55 -165 -26 -162H-8", white, 10) + sparkle(47, -121, 13, cyan);
  return group(suit, x, y, scale, angle);
}

function object(text: string, x: number, y: number, scale: number) {
  const pencil = /\b(pencils?|pens?|markers?)\b/i.test(text);
  const shape = pencil
    ? rect(-16, -98, 32, 165, 5, gold, ink, 4) + line("M8 -67V64", "#e69038", 8) +
      rect(-17, -103, 34, 32, 8, coral, ink, 4) + rect(-18, -79, 36, 17, 2, white, ink, 3) +
      path("M-16 67H16L0 108Z", white, ink, 3) + path("M-7 90H7L0 108Z", ink)
    : circle(0, 0, 48, gold, ink, 5) + line("M-29 -9Q-21 -32 4 -30", white, 8);
  return group(shape, x, y, scale, 34);
}

function cabin(text: string, floor: boolean) {
  const window = '<defs><clipPath id="port"><circle cx="723" cy="382" r="211"/></clipPath></defs>' +
    circle(723, 382, 246, "#385777", shadow, 10) + circle(723, 382, 215, deep, ink, 10) +
    '<g clip-path="url(#port)">' + stars() + earth(748, 835, 430) + "</g>" +
    repeat(12, i => group(circle(0, -231, 6, cyan), 723, 382, 1, i * 30));
  const room = rect(42, 64, 996, 834, 108, "#294562", "#496885", 16) +
    rect(88, 104, 904, 739, 84, "#16324e", ink, 9) + window +
    repeat(4, i => rect(159 + i * 75, 154, 49, 11, 5, shadow)) +
    rect(120, 810, 840, 39, 10, shadow, ink, 7) + line("M132 814H949", white, 9) +
    repeat(9, i => line(`M${163 + i * 91} 831h32`, "#547a9c", 9));
  const person = astronaut(383, 446, 1.12, -13);
  if (floor) {
    return [
      room + person,
      line("M241 739H467", cyan, 5) + line("M241 800H467", cyan, 5) + line("M256 739V800", cyan, 5) +
        label("Gap", 365, 770, 167, 44, cyan),
      arrow(620, 615, 620, 751, coral, 13) + arrow(781, 830, 781, 966, coral, 13) +
        pill("No push from the floor", 391, 963, 593, mint, 47),
    ];
  }
  return [
    room + person,
    object(text, 746, 277, 1.2) + sparkle(857, 288, 23, white),
    pill("Floating in the cabin", 540, 974, 607, gold, 48),
  ];
}

function gravity(text: string) {
  // The arrows represent acceleration, equal to diagram precision here.
  // Offset them toward a common Earth center rather than a single edge.
  const pulls = [202, 540, 878].map(x => {
    const distance = Math.hypot(540 - x, 1890 - 568);
    return arrow(x, 568, x + 175 * (540 - x) / distance, 568 + 175 * (1890 - 568) / distance, coral, 15);
  }).join("");
  return [
    stars() + earth(540, 1890, 1080) + station(540, 338, .49) +
      astronaut(211, 339, .68, -10) + object(text, 879, 337, 1.14),
    pulls,
    pill("Gravity pulls them all", 540, 132, 644, coral, 49) + pill("Earth", 540, 944, 219, cyan),
  ];
}

function sideways() {
  // Both circles are centered at (340, 1310). The velocity at the top
  // is horizontal. Gravity points inward, continuously bending the path.
  const arc = "M80 344.39A1000 1000 0 0 1 1000 558.73";
  return [
    stars() + earth(340, 1310, 806) + station(340, 310, .6),
    arrow(570, 310, 975, 310, gold, 14) + label("Sideways speed", 750, 224, 442, 50, gold),
    arrow(340, 385, 340, 480, coral, 13) + label("Gravity", 207, 435, 194, 46, coral),
    line(arc, cyan, 9) + station(340, 310, .6) +
      group(path("M-24 -19L18 0L-24 19Z", cyan), 966, 530, 1, 39) +
      pill("Curved path", 776, 649, 361, cyan, 45),
  ];
}

function orbit(shared: boolean) {
  const track = (start: number, end: number) => {
    const point = (degrees: number) => {
      const r = degrees * Math.PI / 180;
      return [540 + 373 * Math.sin(r), 512 - 373 * Math.cos(r)];
    };
    const [x, y] = point(start), [u, v] = point(end);
    const [a, b] = point(end - 29);
    return line(`M${x} ${y}A373 373 0 0 1 ${u} ${v}`, cyan, 8) +
      group(path("M-22 -20L19 0L-22 20Z", cyan), a, b, 1, end - 29);
  };
  return [
    stars() + earth(540, 512, 252),
    track(0, 120) + station(540, 139, .59),
    track(120, 240) + track(240, 360) + station(540, 139, .59),
    pill(shared ? "One shared orbit" : "Orbital path", 540, 977, 507, cyan, 48),
  ];
}

/** Only choose these diagrams when the scene establishes an orbital setting.
 * A falling object, a floating boat or a planet's orbit alone isn't enough. */
export function orbitDiagram(text: string) {
  // The illustrations show Earth, not an arbitrary body or a lunar walk.
  if (/\b(?:Mars|Martian|Moon|lunar|Jupiter|Venus|Saturn|Neptune|Uranus|Mercury|Pluto)\b/i.test(text)) return;
  const terrestrial = /\bEarth\b/i.test(text);
  const inOrbit = /\borbit(?:s|ing|al)?\b/i.test(text);
  const station = /\b(?:space ?stations?|ISS)\b/i.test(text) ||
    (/\bstation\b/i.test(text) && /\bastronauts?\b/i.test(text)) ||
    (/\bstations?\b/i.test(text) && (terrestrial || inOrbit || /\b(?:free[ -]?fall|weightless|microgravity)\b/i.test(text)));
  const crew = station || /\b(?:astronauts?|cosmonauts?|spacecraft|spaceships?)\b/i.test(text);
  if (!crew && !(terrestrial && /\b(?:satellites?|shuttles?)\b/i.test(text))) return;
  if (station && /\bfloat(?:s|ing)?\b/i.test(text) && /\b(?:in|inside) (?:the |a )?space station\b/i.test(text)) return cabin(text, false);
  const sidewaysMotion = /\b(?:sideways|horizontal\w*|tangen\w*|forward|curves?|curving|orbital speed)\b/i.test(text);
  const falling = /\b(?:free[ -]?fall\w*|falls?|falling|weightless\w*|float\w*|microgravity)\b/i.test(text);
  if (sidewaysMotion && (station || terrestrial || falling || inOrbit)) return sideways();
  if (inOrbit && (station || terrestrial || falling)) return orbit(crew);
  if (!crew) return;
  if (/\b(?:floor|feet|boots?|support)\b/i.test(text) && falling) return cabin(text, true);
  if ((terrestrial || station) && /\b(?:gravit\w*|pull\w*|attract\w*)\b/i.test(text)) return gravity(text);
  if (falling || /\b(?:releases?|lets? go|drops?)\b/i.test(text)) return cabin(text, false);
}
