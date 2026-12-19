import {
  arrow,
  circle,
  coral,
  cyan,
  gold,
  group,
  ink,
  label,
  lilac,
  line,
  mint,
  opacity,
  path,
  pill,
  rect,
  repeat,
  sparkle,
  white,
} from "./art-tools";

const spectrum = ["#ff6a5b", "#ff9743", "#ffe76d", "#86eca0", "#56d4f7", "#7096ff", "#c59aff"];

export function sun(x: number, y: number, scale = 1) {
  return group(
    circle(0, 0, 267, "url(#glow)") +
      repeat(16, (i) => group(line("M0 -117V-144", gold, 11), 0, 0, 1, 22.5 * i)) +
      circle(0, 0, 94, gold) +
      path("M-68 -23Q-44 -81 19 -69Q-35 -58 -68 -23", white),
    x,
    y,
    scale,
  );
}

export function cloud(x: number, y: number, scale: number, storm = false) {
  const shape = "M-155 62A63 63 0 0 1 -144 -64A84 84 0 0 1 13 -102A92 92 0 0 1 151 -49A56 56 0 0 1 158 62Z";
  return group(
    path(shape, storm ? "#5981ae" : "#a0daed") +
      path(
        "M-155 30A47 47 0 0 1 -142 -64A85 85 0 0 1 12 -102A92 92 0 0 1 149 -47Q107 -64 68 -12Q25 -33 -16 -3Q-73 -33 -105 30Z",
        storm ? "#7099c4" : white,
      ) +
      line("M-153 98H-46M-25 98H-5M75 121H146", storm ? "#6e9bcb" : "#91dbee", 10),
    x,
    y,
    scale,
  );
}

function rain(x: number, y: number, w: number, h: number, count: number) {
  return repeat(count, (i) => {
    const left = x + ((i * 97.21) % w);
    const top = y + ((i * 72.76) % h);
    return opacity(0.35 + (i % 4) / 8, line(`M${left} ${top}l-13 34`, "#85dfff", 4 + (i % 5)));
  });
}

export function hills() {
  return (
    path("M0 794Q157 570 351 710T681 812Q860 640 1080 627V1080H0Z", "#30678b") +
    path("M0 692Q154 747 368 870Q611 941 795 816Q935 746 1080 772V1080H0Z", "#195072") +
    path("M0 920Q225 822 454 887T780 928Q923 866 1080 877V1080H0Z", "#288c93") +
    repeat(17, (i) => {
      const x = i * 75 - 48;
      return group(path("M-36 0L-11 -57H-28L0 -128L29 -57H12L37 0Z", "#124a5e"), x, 991 + Math.cos(i) * 23, 0.5 + ((i * 37) % 85) / 100);
    }) +
    path("M0 991Q311 896 606 978T1080 943V1080H0Z", ink)
  );
}

/** Profile of an observer looking to the right, with the sun behind them. */
export function observer(x: number, y: number, scale: number) {
  return group(
    line("M-15 -126L-20 -9H-46M10 -131L25 -9H43", ink, 31) +
      path("M-50 -107Q-79 -198 -31 -235Q50 -245 39 -117L50 -98Z", gold, ink, 6) +
      line("M-26 -194L-16 -138L15 -122", "#d98735", 19) +
      path("M-33 -240V-297Q-27 -336 30 -318L49 -296V-278L62 -265L49 -259Q53 -226 25 -225L14 -210H-13Z", "#ffa477", ink, 6) +
      path("M-24 -228C-89 -207 -79 -289 -54 -302C-37 -338 12 -343 26 -303Q24 -274 1 -273Q-17 -302 -26 -273Q-32 -260 -21 -255Z", ink) +
      circle(32, -280, 5, ink) +
      line("M46 -245L37 -246", ink, 4) +
      path("M-57 -301Q-56 -368 -8 -366Q42 -363 50 -312L87 -310Q89 -293 -55 -290Z", coral, ink, 6) +
      path("M-40 -203Q-76 -204 -83 -168L-77 -108L-32 -103Q-48 -161 -40 -203Z", coral, ink, 6),
    x,
    y,
    scale,
  );
}

function bow(x: number, y: number, scale: number) {
  return group(
    spectrum
      .map((c, i) => {
        const r = 469 - i * 26;
        return line(`M${-r} 0A${r} ${r} 0 0 1 ${r} 0`, c, 27);
      })
      .join(""),
    x,
    y,
    scale,
  );
}

function drop(x: number, y: number, r: number) {
  return (
    circle(x, y, r, "url(#water)", cyan, 7) +
    group(line("M-76 -29Q-62 -73 -16 -79", "#abeffd", 8) + line("M23 80Q44 76 58 60", cyan, 5), x, y, r / 100)
  );
}

export function rainbow(n: number) {
  switch (n) {
    case 1:
      return [
        sun(206, 298, 0.92) +
          opacity(0.33, path("M248 256L1010 447L870 660L241 335Z", gold)) +
          bow(1046, 812, 1.06) +
          rain(731, 372, 330, 349, 32) +
          cloud(824, 221, 0.97) +
          hills() +
          observer(460, 943, 1.39),
        pill("Rain", 877, 589, 187, cyan, 43) + line("M550 538L666 463", white, 5) + sparkle(691, 444, 23),
        label("Sun", 204, 109, 210, 48, gold),
      ];
    case 2:
      return [
        sun(218, 403, 0.94) +
          line("M320 403L509 403", white, 38) +
          path("M379 697L566 250L750 697Z", "url(#water)", cyan, 7) +
          path("M379 697L476 635L566 250Z", "#68cce7") +
          path("M476 635L378 697H750Z", "#2883af") +
          path("M499 422L511 384L656 451L675 506Z", white) +
          pill("White light", 261, 152, 324, white) +
          label("Prism", 555, 793, 300, 47, cyan),
        spectrum.map((c, i) => line(`M${650 + i * 4.1} ${451 + i * 9}L965 ${655 + i * 45}`, c, 13)).join("") +
          sparkle(591, 298, 33) +
          sparkle(416, 640, 21),
      ];
    case 3:
      return [
        drop(540, 530, 334) +
          label("Air", 201, 138, 158, 48, white) +
          label("Water", 540, 706, 342, 56, white) +
          line("M122 243H370", white, 16) +
          arrow(136, 243, 266, 243, white, 12),
        opacity(0.56, `<path d="M279 90L571 577" fill="none" stroke="${white}" stroke-width="5" stroke-dasharray="17 17"/>`) +
          spectrum.map((c, i) => line(`M370 243L786 ${354 + i * 14}`, c, 9)).join("") +
          circle(370, 243, 12, white),
        label("Red", 647, 277, 164, 40, white) + label("Violet", 735, 513, 166, 40, white) + pill("Refraction", 540, 958, 355, cyan),
      ];
    case 4:
      return [
        drop(540, 530, 334) +
          line("M-9 243H370L851 409", white, 13) +
          arrow(75, 243, 231, 243, white, 13) +
          arrow(477, 280, 639, 336, white, 13),
        line("M851 409L608 857", white, 13) +
          arrow(809, 487, 746, 605, white, 13) +
          circle(852, 410, 15, gold) +
          sparkle(852, 410, 47, gold) +
          line("M869 398L953 292V176H789", gold, 5) +
          label("Bounce", 694, 174, 179, 44, gold),
        line("M608 857L359 1085", white, 13) + arrow(600, 865, 440, 1010, white, 13) + label("Exit", 326, 1012, 129, 53, white),
      ].map((layer) => group(layer, 96, 11, 0.87));
    case 5:
      return [
        group(
          path("M-111 0Q-7 -117 107 0Q-7 117 -111 0Z", white) + circle(3, 0, 53, cyan) + circle(3, 0, 31, ink) + circle(13, -14, 9, white),
          223,
          822,
          0.98,
          -30,
        ) +
          drop(793, 237, 105) +
          drop(873, 567, 106) +
          arrow(274, 189, 688, 189, white, 9) +
          arrow(414, 507, 777, 507, white, 9) +
          pill("Eye", 226, 965, 181, white),
        line("M700 189L888 231L807 341", spectrum[0], 12) +
          arrow(807, 341, 311, 753, spectrum[0], 14) +
          label("Red", 590, 410, 180, 48, coral),
        line("M785 507L971 556L884 671", lilac, 12) + arrow(884, 671, 340, 801, lilac, 14) + label("Violet", 674, 828, 188, 48, lilac),
      ];
    default: {
      const foreground =
        opacity(0.45, rain(83, 574, 921, 219, 37)) + cloud(146, 702, 0.75) + cloud(897, 692, 0.86) + hills() + observer(520, 1002, 0.9);
      return [
        foreground,
        bow(540, 765, 0.97) +
          foreground +
          sparkle(261, 237, 29, gold) +
          sparkle(824, 177, 22) +
          sparkle(148, 311, 15) +
          sparkle(769, 254, 13, cyan) +
          sparkle(419, 159, 14),
      ];
    }
  }
}

function bolt(x: number, y: number, scale = 1) {
  const d = "M45 -235L-141 34L-24 21L-100 245L141 -47L34 -33L118 -235Z";
  return group(
    circle(0, 0, 310, "url(#glow)") +
      path(d, "#ffa140") +
      path("M60 -230L-114 16L-5 1L-70 197L111 -34L14 -18L94 -230Z", "#fff46b") +
      path("M83 -227L-73 -6L16 -11L-49 148L78 -21L-3 -7Z", white),
    x,
    y,
    scale,
  );
}

function city() {
  return repeat(17, (i) => {
    const h = 90 + ((i * 39) % 130);
    return group(
      rect(0, -h, 79, h, 0, ink) +
        repeat(
          Math.floor(h / 36) - 1,
          (k) =>
            rect(14, -h + 16 + k * 34, 16, 18, 2, (i + k) % 5 === 0 ? gold : "#2e5679") +
            rect(48, -h + 16 + k * 34, 16, 18, 2, (i + k) % 4 === 0 ? gold : "#2e5679"),
        ),
      i * 74 - 12,
      1080,
    );
  });
}

function waves(x: number, y: number, scale = 1, color = cyan) {
  return group(
    repeat(3, (i) => {
      const r = 50 + i * 33;
      return line(`M${r * 0.68} -${r * 0.74}A${r} ${r} 0 0 1 ${r * 0.68} ${r * 0.74}`, color, 12);
    }),
    x,
    y,
    scale,
  );
}

function clock(x: number, y: number, scale = 1, longer = false) {
  return group(
    circle(0, 0, 135, ink, cyan, 11) +
      rect(-26, -184, 52, 24, 10, white) +
      line("M0 -160V-142", white, 12) +
      repeat(12, (i) => group(line("M0 -108V-93", white, 6), 0, 0, 1, 30 * i)) +
      path(longer ? "M0 0V-86A86 86 0 1 1 -86 0Z" : "M0 0V-86A86 86 0 0 1 86 0Z", coral) +
      line(longer ? "M0 0H-78" : "M0 0H78", white, 8) +
      circle(0, 0, 11, white),
    x,
    y,
    scale,
  );
}

export function thunder(n: number) {
  switch (n) {
    case 1: {
      const foreground = cloud(576, 301, 1.54, true) + cloud(303, 343, 0.83, true) + city();
      return [
        rain(0, 331, 1090, 576, 159) + opacity(0.36, cloud(810, 310, 1.47, true) + cloud(143, 297, 1.72, true)) + foreground,
        line("M464 497L266 600L306 632L145 774M620 526L733 624L702 634L880 831", "#9dd1ff", 6) + bolt(514, 574, 1.3) + foreground,
      ];
    }
    case 2:
      return [
        repeat(70, (i) => {
          const x = ((i * 107 + 23) % 1032) + 22;
          const y = ((i * 238 + 112) % 931) + 52;
          const warm = Math.abs(x - 540) < 240;
          return group(
            circle(-11, 0, 13, warm ? coral : cyan) + circle(11, 0, 13, warm ? gold : "#87baff"),
            x,
            y,
            0.58 + (i % 7) / 11,
            i * 42,
          );
        }) + bolt(532, 497, 1.47),
        circle(534, 493, 473, "url(#glow)") +
          opacity(0.25, line("M641 136L410 522L590 481L425 892", coral, 170)) +
          sparkle(747, 350, 54, gold) +
          sparkle(345, 647, 38) +
          pill("Hot air", 532, 945, 286, coral),
      ];
    case 3:
      return [
        bolt(540, 536, 0.46) + circle(540, 536, 162, "none", gold, 15),
        repeat(3, (i) => circle(540, 536, 243 + i * 81, "none", cyan, 12 - i * 3)),
        repeat(8, (i) => group(arrow(0, -195, 0, -361, gold, 14), 540, 536, 1, 45 * i)) + pill("Sound waves", 540, 969, 396, cyan),
      ];
    case 4:
      return [
        label("Light", 203, 169, 272, 56, gold) + bolt(201, 343, 0.48) + arrow(328, 350, 956, 350, gold, 17) + sparkle(969, 350, 52, white),
        label("Sound", 217, 633, 275, 56, cyan) +
          waves(124, 801, 1.49) +
          arrow(338, 803, 532, 803, cyan, 17) +
          `<path d="M563 803H964M965 397V826" fill="none" stroke-width="5" stroke="#6a97b1" stroke-dasharray="16 16"/>`,
      ];
    case 5:
      return [
        bolt(212, 692, 0.56) +
          waves(307, 712, 0.89) +
          waves(475, 712, 0.89) +
          waves(643, 712, 0.89) +
          group(
            rect(-93, -37, 186, 142, 2, white) +
              path("M-118 -36L0 -151L118 -36Z", coral) +
              rect(-58, -8, 49, 56, 2, ink) +
              rect(22, 10, 48, 95, 3, ink) +
              circle(-33, 13, 11, gold) +
              path("M-51 47Q-33 6 -15 47Z", gold),
            866,
            740,
          ),
        clock(540, 298, 0.83) + label("~3 seconds", 540, 487, 633, 63, cyan),
        line("M205 877V924M205 901H867M867 877V924", white, 7) + pill("1 km", 538, 900, 216, gold),
      ];
    default:
      return [
        label("Near", 198, 176, 241, 55, gold) +
          bolt(191, 354, 0.48) +
          waves(279, 353, 0.83, gold) +
          line("M418 354H513", gold, 7) +
          clock(638, 354, 0.6) +
          label("Short wait", 643, 496, 366, 45, white),
        label("Far", 182, 625, 236, 55, cyan) +
          bolt(191, 810, 0.48) +
          waves(279, 811, 0.83) +
          waves(431, 811, 0.83) +
          waves(583, 811, 0.83) +
          clock(892, 811, 0.6, true) +
          label("Longer wait", 824, 954, 350, 45, mint),
      ];
  }
}
