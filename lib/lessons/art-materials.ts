import {
  arrow,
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
  pill,
  rect,
  repeat,
  sparkle,
  white,
} from "./art-tools";

function spoon(x: number, y: number, scale: number, wood = false, angle = 0) {
  const shape =
    "M-37 9C-164 -46 -167 -220 -103 -317C-52 -393 50 -397 105 -316C169 -214 157 -42 37 9Q13 60 35 280C47 359 -47 359 -35 280Q-13 60 -37 9Z";
  const bowl = "M0 -33C-112 -42 -131 -195 -73 -295C-40 -349 40 -349 73 -295C131 -195 112 -42 0 -33Z";
  return group(
    path(shape, wood ? "#eb9e51" : "url(#silver)", wood ? "#ffce85" : "#e6faff", 6) +
      path(bowl, wood ? "#ab502f" : "#447ba1") +
      path("M-87 -136Q-9 8 83 -137Q105 -327 6 -329Q137 -330 95 -154Q78 -42 5 -33Q-72 -31 -87 -136Z", wood ? "#c36b35" : "#85bed6") +
      (wood
        ? line(
            "M-31 -306Q34 -287 7 -227T24 -121M-71 -258C-53 -193 -39 -129 -3 -65M59 -258Q32 -230 61 -181M0 23Q-14 92 -3 165T14 303M-15 233L-16 290",
            "#d77e3c",
            9,
          )
        : line("M-72 -206Q-66 -282 -20 -298M-67 -165L-62 -150M-3 33L4 237", white, 12) +
          sparkle(100, -253, 48, white) +
          sparkle(142, -293, 19, cyan)),
    x,
    y,
    scale,
    angle,
  );
}

function thermometer(x: number, y: number) {
  return group(
    rect(-32, -161, 64, 300, 32, white) +
      rect(-13, -129, 26, 261, 13, "#a8d2df") +
      rect(-13, -23, 26, 176, 13, coral) +
      circle(0, 131, 60, white) +
      circle(0, 131, 39, coral) +
      repeat(7, (i) => line(`M58 ${-145 + i * 31}h${i % 2 === 0 ? 37 : 23}`, cyan, 6)),
    x,
    y,
  );
}

function fingertip(x: number, y: number, scale = 1) {
  return group(
    path(
      "M-425 -226H-252C-201 -226 -148 -289 -89 -280L60 -240C98 -224 80 -179 44 -183L-50 -194L-48 -165H155C231 -164 236 -64 154 -61H21C-39 -26 -147 -1 -238 -37H-425Z",
      "#feaa7e",
      ink,
      7,
    ) +
      path("M-323 -89H-192Q-94 -68 14 -95L196 -87Q180 -61 140 -62H18Q-61 -7 -221 -30H-324Z", "#ed825f") +
      path("M103 -162H154Q198 -159 201 -122L140 -119Q98 -118 103 -162Z", "#ffe0bc") +
      line("M43 -143L47 -117M-115 -156Q-49 -175 -16 -165", "#ca684f", 6) +
      path("M-505 -255H-293V-11H-505Z", "#2a899d") +
      rect(-328, -263, 57, 263, 18, cyan),
    x,
    y,
    scale,
  );
}

function contact(wood: boolean) {
  const c = wood ? gold : cyan;
  // The dark keyline keeps the energy arrows visible on reflective surfaces.
  const energy = (x: number, y: number, xx: number, yy: number, w: number) =>
    arrow(x, y, xx, yy, ink, w + 4) + arrow(x, y, xx, yy, wood ? gold : coral, w);
  return [
    fingertip(415, 435, 1.38) + spoon(488, 487, 1.2, wood, 90) + pill(wood ? "Wood" : "Metal", 540, 754, 285, c),
    opacity(0.35, circle(572, 355, wood ? 183 : 268, "url(#glow)")) +
      repeat(3, (i) => energy(467 + i * 100, 280, 467 + i * 100, wood ? 411 : 577, wood ? 11 : 18)),
    (wood ? line("M413 454Q535 481 689 446", gold, 10) : energy(410, 490, 195, 490, 16) + energy(710, 490, 846, 490, 16)) +
      label(wood ? "Slower heat transfer" : "Faster heat transfer", 540, 900, 818, 61, white),
  ];
}

export function heat(n: number) {
  switch (n) {
    case 1:
      return [
        circle(310, 486, 261, "#1c4965") + circle(770, 486, 261, "#3d3950") + spoon(321, 497, 1, false, -12) + spoon(759, 497, 1, true, 12),
        pill("Metal", 318, 923, 275, cyan, 49) + pill("Wood", 764, 923, 275, gold, 49),
      ];
    case 2:
      return [
        spoon(180, 566, 0.68) + spoon(738, 566, 0.68, true) + thermometer(362, 538) + thermometer(904, 538),
        line("M503 492H592M503 543H592", white, 20) + pill("Room temperature", 540, 178, 592, mint, 49),
      ];
    case 3:
      return [
        fingertip(360, 486, 1.5) +
          spoon(412, 530, 0.98, false, 90) +
          spoon(412, 824, 0.98, true, 90) +
          label("Warm skin", 763, 141, 462, 59, coral),
        arrow(518, 320, 518, 520, ink, 18) +
          arrow(518, 320, 518, 520, gold, 13) +
          arrow(619, 320, 619, 520, ink, 18) +
          arrow(619, 320, 619, 520, gold, 13) +
          label("Heat", 858, 340, 288, 56, gold) +
          line("M749 339H668", gold, 6),
      ];
    case 4:
      return contact(false);
    case 5:
      return contact(true);
    default:
      return [
        group(
          repeat(9, (i) => {
            const x = (i % 3) * 122,
              y = Math.floor(i / 3) * 125;
            return rect(x, y, 114, 117, 7, "url(#silver)") + line(`M${x + 11} ${y + 100}L${x + 91} ${y + 18}`, "#d6f2f8", 7);
          }) +
            sparkle(316, 84, 46) +
            sparkle(84, 239, 29),
          116,
          341,
        ) +
          group(
            rect(0, 0, 358, 366, 18, "#df6449") +
              repeat(15, (i) => line(`M${i * 24 + 10} -23v22M${i * 24 + 10} 366v23`, white, 11)) +
              line("M25 60H333M25 305H333", gold, 10) +
              repeat(3, (i) =>
                group(path("M-46 0L0 -83L46 0L0 83Z", i === 1 ? gold : white) + path("M-20 0L0 -39L20 0L0 39Z", coral), 67 + i * 112, 182),
              ),
            607,
            341,
          ) +
          label("Which feels colder?", 540, 171, 889, 67, white),
        pill("Tile", 296, 848, 215, cyan) + pill("Rug", 784, 848, 215, gold),
      ];
  }
}

function cell(x: number, y: number, scale: number, angle = 0) {
  return group(
    path("M-121 14C-119 -119 115 -127 124 -3C133 114 -128 138 -121 14Z", mint, "#eaffcf", 8) +
      circle(-28, 6, 54, "#5abdb2") +
      circle(-39, -5, 36, "#38859c") +
      circle(64, 12, 23, "#e5ffc2") +
      circle(43, -32, 10, "#52c2b2") +
      circle(16, 53, 10, white) +
      circle(114, -62, 44, mint, "#eaffcf", 7) +
      circle(115, -61, 23, "#47a099"),
    x,
    y,
    scale,
    angle,
  );
}

function sugar(x: number, y: number, s = 1) {
  return group(
    path("M0 -62L62 -34V37L0 64L-62 37V-34Z", white) +
      path("M-62 -34L0 -5V64L-62 37Z", "#efd8af") +
      path("M0 -5L62 -34V37L0 64Z", "#b29476") +
      repeat(9, (i) => circle(-49 + (i % 3) * 16, -7 + Math.floor(i / 3) * 14 + (i % 3) * 5, 3, "#d4b68f")),
    x,
    y,
    s,
  );
}

function loaf(x: number, y: number, s: number) {
  return group(
    path("M-238 49C-233 -167 225 -183 245 42C254 155 -242 169 -238 49Z", "url(#loaf)", "#ffca71", 6) +
      path(
        "M-190 -17Q-159 -98 -80 -94Q-153 -62 -190 -17M-85 -13Q-47 -129 41 -114Q-45 -68 -85 -13M30 -9Q63 -110 141 -88Q67 -50 30 -9",
        white,
      ) +
      repeat(25, (i) => group(line("M-5 -1L4 1", "#ffdf90", 6), -191 + ((i * 79) % 396), 8 + ((17 * i) % 55), 1, 39 * i)),
    x,
    y,
    s,
  );
}

function bowl(x: number, y: number, s: number, risen: boolean) {
  const dough = risen ? "M-201 11C-218 -187 182 -222 201 11Z" : "M-142 69C-135 -31 125 -52 142 69Z";
  const glass = "M-218 -20H218Q200 178 0 178Q-193 178 -218 -20Z";
  return group(
    line("M-213 -20H214", "#579eb7", 20) +
      path(dough, "url(#dough)") +
      path(glass, risen ? "url(#dough)" : "#4485a3", white, 6) +
      (!risen ? path("M-157 94C-147 -34 150 -34 157 94Q0 237 -157 94Z", "url(#dough)") : "") +
      opacity(0.42, path(glass, "#4ccdec")) +
      line("M-222 -20H222", white, 17) +
      line("M-175 18Q-163 69 -111 97", white, 11),
    x,
    y,
    s,
  );
}

function gas(x: number, y: number, r: number) {
  return group(
    circle(0, 0, 100, "#247c9b", "#98eaff", 6) + line("M-72 -18Q-62 -68 -8 -76", white, 9) + line("M38 66Q54 53 63 42", cyan, 7),
    x,
    y,
    r / 100,
  );
}

function slice(x: number, y: number, s: number) {
  return group(
    path("M-169 31C-430 -264 396 -272 184 31L184 205H-169Z", "#ffce83", "#bc562d", 25) +
      path("M-141 18C-387 -226 356 -215 154 18V175H-141Z", white) +
      repeat(18, (i) => {
        const xx = (i % 5) * 54 - 103,
          yy = Math.floor(i / 5) * 65 - 58;
        return circle(xx + (i % 3) * 5, yy + 7 * Math.sin(i), 8 + ((i * 17) % 16), "#dfa564");
      }),
    x,
    y,
    s,
  );
}

export function bread(n: number) {
  switch (n) {
    case 1:
      return [
        bowl(318, 342, 0.94, false) + label("Dough", 317, 151, 371, 58, white),
        arrow(593, 360, 877, 460, gold, 14) +
          loaf(615, 689, 1.46) +
          sparkle(753, 580, 42) +
          sparkle(870, 521, 18, gold) +
          label("Bread", 617, 938, 329, 57, gold),
      ];
    case 2:
      return [
        cell(684, 631, 1.76, -33) + cell(295, 798, 0.91, 23) + pill("Yeast", 691, 933, 266, mint),
        sugar(201, 286, 1.1) +
          sugar(371, 369, 0.7) +
          sugar(376, 170, 0.81) +
          arrow(396, 482, 508, 573, white, 14) +
          pill("Sugars", 675, 216, 290, gold) +
          line("M523 217H460", gold, 7),
      ];
    case 3:
      return [
        cell(338, 807, 1.49, 16) + gas(545, 663, 39) + gas(726, 572, 74),
        gas(807, 341, 135) + gas(453, 327, 186) + gas(191, 464, 59) + gas(879, 753, 39) + label("CO₂", 453, 327, 285, 106, white),
        pill("Carbon dioxide", 714, 942, 452, cyan, 44),
      ];
    case 4:
      return [
        circle(540, 537, 360, "#c27042", gold, 8) +
          repeat(2, (i) =>
            group(
              line(
                "M-137 -321C-281 -122 -150 -18 -112 26Q-38 149 -118 324M56 -336Q-62 -209 20 -78Q118 77 16 343M206 -278Q108 -158 229 7T214 263",
                white,
                11,
              ) +
                line(
                  "M-253 -236Q-266 -60 -188 33T-236 248M-43 -339Q-109 -175 -51 -116Q56 -9 -44 334M134 -301Q89 -114 151 -44T134 306",
                  gold,
                  8,
                ),
              540,
              537,
              1,
              i * 90,
            ),
          ) +
          pill("Gluten", 540, 124, 280, gold),
        gas(382, 403, 98) +
          gas(663, 407, 117) +
          gas(442, 675, 111) +
          gas(685, 671, 94) +
          gas(546, 515, 42) +
          pill("Gas pockets", 540, 960, 375, cyan),
      ];
    case 5:
      return [
        bowl(307, 643, 1, false) + pill("Before", 307, 900, 260, white),
        bowl(779, 643, 1, true) +
          arrow(484, 459, 615, 390, gold, 14) +
          arrow(783, 456, 783, 237, mint, 14) +
          pill("After", 779, 900, 262, mint),
      ];
    default:
      return [
        loaf(414, 456, 1.29) + repeat(3, (i) => group(line("M0 0Q28 -30 0 -65T0 -129", coral, 13), 252 + i * 127, 249, 1)),
        slice(709, 663, 1.18),
        line("M586 671L400 839H226", ink, 15) +
          line("M586 671L400 839H226", gold, 8) +
          circle(586, 671, 16, coral) +
          label("Air pockets", 312, 914, 431, 57, white),
      ];
  }
}
