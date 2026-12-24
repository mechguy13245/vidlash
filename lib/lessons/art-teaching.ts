import { earth, stars } from "./art-orbit";
import { pizzaDiagram } from "./art-pizza";
import type { LessonPalette } from "./visual-themes";
import { cloud, hills, observer, sun } from "./art-sky";
import { arrow, circle, coral, cyan, gold, group, ink, label, line, mint, opacity, path, pill, rect, repeat, white } from "./art-tools";

// The Sun is on the left in both the space diagram and the view from the ground.
function moon(x: number, y: number, radius: number, sky = false) {
  const unlit = sky ? "" : circle(0, 0, 100, "#456789", "#7192ad", 4);
  return group(unlit + path("M0 -100A100 100 0 0 0 0 100Z", white) +
    circle(-54, -21, 23, "#cfdae0") + circle(-28, 48, 14, "#cfdae0") +
    circle(-34, -60, 9, "#cfdae0") + circle(-75, 19, 7, "#cfdae0"),
    x, y, radius / 100);
}

function daytimeMoon(es: boolean, phase: string) {
  if (phase === "orbit") {
    const tip = path("M-31 -24L28 0L-31 24Z", cyan);
    return [
      stars() + earth(540, 525, 195) + pill(es ? "Tierra" : "Earth", 540, 529, 225, cyan, 53),
      circle(540, 525, 372, "none", cyan, 9) + group(tip, 277, 262, 1, 135) +
        group(tip, 803, 788, 1, -45),
      moon(803, 262, 75) + label(es ? "Luna" : "Moon", 850, 121, 274, 53) +
        label(es ? "Órbita lunar" : "Lunar orbit", 540, 982, 514, 57, cyan),
    ];
  }
  if (phase === "visible") {
    // Compare the lit areas in separate windows, never two Moons in one sky.
    return [
      rect(60, 167, 459, 707, 53, "#5f9bcb") + rect(561, 167, 459, 707, 53, "#2868a5") +
        cloud(254, 743, .52) + cloud(870, 744, .52),
      opacity(.63, path("M331 309A157 157 0 0 0 331 623A126 157 0 0 1 331 309Z", white)) +
        label(es ? "Más difícil" : "Harder to see", 289, 948, 430, 47),
      moon(865, 466, 157, true) + label(es ? "Más fácil" : "Easier to see", 791, 948, 430, 47),
    ];
  }
  if (phase === "sky") {
    // On a blue sky only the bright part of the Moon stands out.
    return [
      '<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#2063ac"/><stop offset="1" stop-color="#80e2fa"/></linearGradient></defs>' +
        rect(0, 0, 1080, 1080, 0, "url(#sky)") + sun(193, 221, .88) +
        cloud(211, 502, .68) + cloud(937, 545, .48) + hills() + observer(378, 949, .92),
      moon(827, 226, 128, true),
      pill(es ? "Luna" : "Moon", 780, 424, 245, white, 55),
    ];
  }
  const horizon = '<path d="M58 672H497M592 672H1022" stroke="#95efd2" stroke-width="7" stroke-dasharray="20 14"/>' +
    label(es ? "Horizonte" : "Horizon", 232, 610, 336, 53, mint);
  // The horizon runs through the observer's eye, parallel to the tangent
  // at their feet. Both the Sun and the Moon lie above this line.
  const scene = earth(540, 1080, 282) + observer(540, 798, .45) +
    pill(es ? "Tierra" : "Earth", 540, 930, 265, cyan, 54) +
    sun(182, 237, .78) + label(es ? "Sol" : "Sun", 182, 407, 241, 55, gold) +
    moon(869, 237, 100) + label(es ? "Luna" : "Moon", 898, 407, 235, 55);
  if (phase === "horizon") {
    return [
      scene, horizon,
      '<path d="M577 644L798 335" stroke="#fff5dd" stroke-width="8" stroke-dasharray="16 14"/>',
    ];
  }
  return [
    scene + horizon,
    arrow(315, 237, 754, 237, gold, 13) + label(es ? "Luz solar" : "Sunlight", 537, 157, 393, 53, gold),
    arrow(798, 335, 577, 644, white, 13) +
      label(es ? "Luz reflejada" : "Reflected light", 848, 556, 338, 52, white, true),
  ];
}

function iceCube(x: number, y: number, angle: number) {
  return group(rect(-63, -60, 126, 120, 20, "#9deafa", white, 5) +
    path("M-59 39L-35 17H34L58 39Q58 55 41 55H-41Q-59 55 -59 39", "#65bedb") +
    line("M-39 9V-24Q-39 -38 -24 -38H14", "#edffff", 11) +
    circle(23, -9, 9, "#c8f7ff"), x, y, 1, angle);
}

function bead(x: number, y: number, radius: number) {
  return group(path("M0 -66C-14 -43 -44 -13 -44 7A44 44 0 0 0 44 7C44 -13 14 -43 0 -66Z", "url(#water)", "#d2ffff", 7) +
    line("M-21 7Q-19 23 -8 25", white, 9), x, y, radius / 44);
}

function closeUp(glass: string, es: boolean) {
  const detail = '<defs><clipPath id="detail"><circle cx="730" cy="522" r="283"/></clipPath></defs>' +
    '<g clip-path="url(#detail)">' + rect(440, 232, 580, 580, 0, ink) +
    rect(440, 232, 177, 580, 0, "url(#water)") + iceCube(518, 447, 18) +
    rect(617, 232, 46, 580, 0, "#90cddd", "#c9f6ff", 6) +
    "</g>" + circle(730, 522, 283, "none", cyan, 9);
  // Grow the drops from fixed points on the *outside* of the cold wall.
  const drops = (radius: number) =>
    bead(665 + radius, 556, radius) + bead(665 + radius * .53, 390, radius * .53) +
    bead(665 + radius * .42, 700, radius * .42);
  return [
    group(glass + bead(746, 574, 22), -84, 206, .59) +
      line("M328 514L535 318M335 580L569 752", cyan, 5) +
      circle(356, 545, 42, "none", cyan, 7) + detail,
    label(es ? "Vapor de agua" : "Water vapor", 713, 123, 586, 59, gold) +
      circle(806, 349, 14, gold) + circle(882, 412, 10, gold) + circle(912, 613, 16, gold) +
      circle(843, 673, 11, gold) + arrow(944, 519, 832, 519, gold, 12),
    drops(17), drops(38),
    drops(66) + pill(es ? "Gotas por fuera" : "Drops outside", 540, 938, 530, cyan, 55),
  ];
}

function condensation(es: boolean, phase: string) {
  const glass = '<ellipse cx="540" cy="878" rx="300" ry="41" fill="#0a1a31"/>' +
    path("M301 260L352 826C358 914 722 914 728 826L779 260Z", "#477895", "#caf8ff", 10) +
    path("M335 386L373 812C379 865 701 865 707 812L745 386Z", "url(#water)") +
    '<ellipse cx="540" cy="386" rx="205" ry="46" fill="#56c9ed" stroke="#a0faff" stroke-width="6"/>' +
    iceCube(422, 383, -18) + iceCube(645, 385, 21) + iceCube(530, 458, 10) +
    opacity(.29, path("M335 386Q540 482 745 386L707 812C701 865 379 865 373 812Z", "#156ba3")) +
    '<ellipse cx="540" cy="260" rx="239" ry="47" fill="#214861" stroke="#caf8ff" stroke-width="10"/>' +
    opacity(.45, line("M344 333L361 539M368 599L373 656M722 493L699 766", "#efffff", 16)) +
    line("M406 847Q540 877 674 847", "#b3f0ff", 7);
  if (phase === "dry") return [
    glass, bead(342, 588, 27) + bead(746, 574, 22) + bead(458, 547, 14),
    bead(731, 723, 36) + bead(531, 693, 39) + bead(412, 717, 24),
  ];
  if (phase === "surface") return [
    glass,
    opacity(.52, line("M267 321L313 809M813 321L767 809", cyan, 34)) +
      repeat(2, i => group(repeat(6, j => group(
        line("M0 0V-77M-19 -60L0 -41L19 -60", cyan, 9), 0, 0, 1, 60 * j,
      )), i ? 934 : 146, 550)),
    label(es ? "Aire más frío" : "Cooler air", 537, 101, 579, 60, cyan) +
      line("M300 102H239L267 298M769 102H841L813 298", cyan, 7),
  ];
  if (phase === "close") return closeUp(glass, es);
  const vapor = repeat(14, i => {
    const offset = 68 + i * 71 % 173;
    const y = 284 + i * 117 % 503;
    return circle(i % 2 ? offset : 1080 - offset, Math.abs(y - 471) < 25 ? y + 44 : y, 8 + i % 5, gold);
  });
  const incoming = arrow(121, 471, 293, 471, gold, 11) + arrow(959, 471, 787, 471, gold, 11);
  if (phase === "cool") return [
    glass + pill(es ? "Vaso frío" : "Cold glass", 540, 980, 418, cyan, 56),
    vapor + label(es ? "Vapor de agua" : "Water vapor", 540, 103, 660, 60, gold),
    incoming,
  ];

  return [
    glass + vapor,
    incoming + bead(342, 588, 27) + bead(746, 574, 22) + bead(458, 547, 14),
    bead(731, 723, 36) + bead(531, 693, 39) + bead(412, 717, 24) +
      bead(617, 550, 32) + bead(466, 646, 12) + bead(648, 748, 18) + bead(325, 434, 17),
    line("M763 767L870 871V948H799", cyan, 7) +
      pill(es ? "Gotas por fuera" : "Drops outside", 540, 951, 525, cyan, 55),
  ];
}

function flotation(es: boolean, phase: string) {
  // The submerged hull is exactly the region from which the water is excluded.
  const submerged = "M186 612H851Q767 730 673 730H306Q222 730 186 612Z";
  const hull = path("M141 504H783L952 454L851 612H186Z", coral, ink, 9) +
    path(submerged, "#a4444d", ink, 9) +
    line("M163 551H779L910 510", white, 16) +
    line("M134 500H786L952 451", ink, 22) + line("M134 495H786L952 446", gold, 12);
  const cabin = rect(281, 346, 381, 151, 12, white, ink, 9) +
    rect(257, 325, 429, 39, 12, coral, ink, 8) +
    repeat(4, i => rect(309 + i * 89, 387, 60, 70, 9, "#418caa", ink, 6) +
      line(`M${326 + i * 89} 427l20 -23`, cyan, 7)) +
    line("M306 318V216", white, 9) + path("M301 217L174 245L301 275Z", coral);
  const sea = rect(0, 612, 1080, 468, 0, "#17517b") +
    line("M58 713H156M76 762H118M876 744H1040M940 794H1008M168 923H273M788 1028H906", "#2a80aa", 11);
  if (phase === "steel") return [
    sea + group(cabin + hull, 310, 165, .73) + line("M0 612H446M930 612H1080", cyan, 9) +
      label(es ? "Barco" : "Ship", 661, 203, 381, 60),
    circle(204, 792, 78, "url(#silver)", white, 5) + line("M160 771Q169 751 191 744", white, 10) +
      arrow(204, 393, 204, 680, gold, 13) +
      label(es ? "Bola de acero" : "Steel ball", 212, 294, 351, 53, gold, true),
  ];
  const loaded = phase === "cargo";
  const crate = rect(677, 381, 100, 105, 8, "#a8643b", gold, 10) +
    line("M686 390L768 477M686 477L768 390", gold, 9);
  const boat = sea + (loaded
    ? group(cabin + crate + hull, 0, 40) + opacity(.54, rect(0, 612, 1080, 42, 0, "#17517b")) +
      line("M0 612H169M877 612H1080", cyan, 9)
    : cabin + hull + line("M0 612H186M851 612H1080", cyan, 9));
  if (phase === "pressure") return [
    boat,
    arrow(106, 735, 199, 669, cyan, 12) + arrow(908, 751, 829, 668, cyan, 12),
    repeat(4, i => arrow(297 + i * 128, 892, 297 + i * 128, 748, cyan, 12)) +
      label(es ? "Presión del agua" : "Water pressure", 540, 981, 694, 57, cyan),
  ];
  if (phase === "displace") return [
    boat,
    path(submerged, "#228faf", cyan, 7) +
      repeat(9, i => line(`M${257 + i * 61} 678l32 -34`, cyan, 7)),
    line("M540 683V863", white, 7) + circle(540, 683, 10, white) +
      pill(es ? "Agua desplazada" : "Displaced water", 540, 916, 628, cyan, 54),
  ];
  // Reveal both forces together. At rest they are equal, opposite and collinear.
  return [
    boat,
    loaded ? arrow(540, 85, 540, 327, coral, 23) + arrow(540, 1028, 540, 786, mint, 23)
      : arrow(540, 87, 540, 289, coral, 23) + arrow(540, 978, 540, 776, mint, 23),
    label(es ? "Peso" : "Weight", 782, 188, 353, 67, coral) +
      label(es ? "Empuje" : "Buoyancy", 796, 877, 385, 67, mint),
  ];
}

// Prepared scene tags carry the quantities and language. Do not infer values
// or relationships from arbitrary words that happen to appear in a script.
export function teachingDiagram(kind: string, parts: string[], palette?: LessonPalette) {
  if (kind === "pizza") return pizzaDiagram(parts, palette);
  const [language, phase] = parts;
  if (parts.length !== 2 || !["en", "es"].includes(language)) return;
  const es = language === "es";
  if (kind === "moon" && ["sky", "orbit", "horizon", "light", "visible"].includes(phase)) return daytimeMoon(es, phase);
  if (kind === "glass" && ["dry", "cool", "surface", "drops", "close"].includes(phase)) return condensation(es, phase);
  if (kind === "boat" && ["steel", "displace", "pressure", "balance", "cargo"].includes(phase)) return flotation(es, phase);
}
