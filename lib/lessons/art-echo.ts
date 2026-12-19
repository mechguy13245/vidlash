import { arrow, circle, coral, cyan, gold, group, ink, label, line, mint, path, pill, rect, repeat, white } from "./art-tools";

// Directional wavefronts, separated vertically to show both legs of the trip.
function fronts(x: number, y: number, direction: 1 | -1, color: string) {
  return repeat(3, i => {
    const start = x + direction * 32 * i, reach = 30 + 14 * i;
    return line(`M${start} ${y - reach}q${direction * reach} ${reach} 0 ${2 * reach}`, color, 10);
  });
}

function source() {
  return path("M78 726L93 563Q106 496 173 481H219Q289 502 304 610L311 726Z", gold, ink, 9) +
    path("M157 494V420L239 439L235 492Q201 532 157 494Z", "#d78059", ink, 7) +
    path("M138 395V322Q197 249 262 316L268 361L293 387L269 395L269 414Q236 410 242 428L269 437Q265 477 212 470L169 445Z", "#ffaa79", ink, 7) +
    path("M145 449Q50 384 113 318Q157 254 226 306Q218 358 178 368L164 419Z", ink) +
    circle(165, 389, 24, "#ffaa79") + line("M155 389Q164 376 174 391", "#b25443", 6) +
    circle(237, 361, 7, ink) + line("M223 343L246 338", ink, 7) +
    path("M96 326Q112 228 192 238Q247 241 264 296L326 294Q342 316 267 319Z", coral, ink, 8) +
    line("M137 289Q150 262 180 262", white, 7) +
    path("M95 561Q146 547 179 596L226 726H78Z", "#dc8536", ink, 7) +
    line("M177 549L208 598", ink, 9);
}

function cliff() {
  return path("M0 627L151 473L301 591L485 474L677 617L862 492L1080 632V731H0Z", "#234664") +
    path("M0 695L299 615L438 661L643 603L803 653L949 601V733H0Z", "#326078") +
    path("M853 730V248L889 191H1080V730Z", "#9e4644", ink, 7) +
    path("M853 730V248L889 191H976L924 289V469L901 517V730Z", coral) +
    line("M854 261L928 243M854 420L923 406M854 587L900 579", "#ffab68", 14) +
    line("M967 336L1080 318M950 500L1080 469M945 650L1080 606", "#6d343c", 15);
}

function delay() {
  const pulse = (x: number, amplitude: number, color: string) =>
    [9, 23, 47, 30, 16, 32, 12].map((h, i) =>
      line(`M${x + 18 * (i - 3)} ${843 - h * amplitude}v${2 * h * amplitude}`, color, 10),
    ).join("");
  return [
    line("M121 843H916", "#6993b3", 4) + arrow(902, 843, 964, 843, white, 9) +
      pulse(233, 1, gold) + label("Sound", 233, 953, 260, 51, gold),
    circle(540, 843, 47, ink, white, 6) + line("M540 814V843L565 858", mint, 7) +
      label("Delay", 540, 953, 225, 49, white),
    pulse(825, .72, cyan) + label("Echo", 825, 953, 253, 51, cyan),
  ];
}

function distances() {
  const trip = (y: number, wall: number, title: string) => [
    group(source(), 60, y - 235, .57) +
      rect(wall, y - 113, 84, 294, 8, "#ac5044") + rect(wall, y - 113, 30, 294, 4, coral) +
      repeat(3, i => line(`M${wall + 8} ${y - 42 + i * 76}l65 -16`, "#ffb276", 8)) +
      arrow(243, y - 16, wall - 14, y - 16, gold, 14),
    arrow(wall - 14, y + 72, 243, y + 72, cyan, 14) +
      pill(title, (243 + wall) / 2, y + 232, 397, cyan, 46),
  ];
  return [...trip(246, 576, "Shorter delay"), ...trip(737, 904, "Longer delay")];
}

export function echoDiagram(text: string) {
  if (/\b(?:software|commands?|code|scripts?|terminal|shell|bash|linux|python|server|network|ping|console|programming|speakerphone|microphone|alexa|amazon|light|mirrors?|radar|sonar|ultrasound)\b/i.test(text)) return;
  const sound = /\b(?:sounds?|voices?|shout\w*|yell\w*|acoustic\w*|hear(?:d|ing|s)?|claps?|ears?)\b/i.test(text);
  const wall = /\b(?:walls?|cliffs?|canyons?|rocks?|hard surfaces?|mountains?|tunnels?)\b/i.test(text);
  const echo = /\becho(?:es|ed|ing)?\b/i.test(text);
  const reflected = /\b(?:reflect\w*|bounc\w*|return\w*|back|repeat\w*|again)\b/i.test(text);
  const outgoing = /\b(?:shout\w*|yell\w*|voices?)\b/i.test(text) && /\b(?:across|trave[l]+\w*|hits?|reach\w*|toward\w*)\b/i.test(text);
  if (!sound || !(echo || (wall && (reflected || outgoing)))) return;
  if (/\b(?:farther|further|nearer|closer|longer distance|greater distance)\b/i.test(text)) return distances();

  const layers = [
    cliff() + source() + fronts(313, 421, 1, gold) + rect(0, 722, 1080, 11, 0, ink) +
      pill("Hard wall", 834, 129, 310, coral, 47),
    arrow(436, 382, 831, 382, gold, 14) + label("Sound travels", 571, 290, 424, 53, gold),
  ];
  if (reflected || echo) {
    const back = fronts(790, 514, -1, cyan) + arrow(670, 513, 342, 513, cyan, 14) +
      label("Reflected sound", 564, 611, 510, 50, cyan);
    if (echo || /\b(?:delay|time|later)\b/i.test(text)) {
      const [initial, wait, repeat] = delay();
      return [layers[0] + initial, layers[1] + wait, back, repeat];
    }
    layers.push(back, pill("Sound travels back", 540, 899, 630, cyan, 50));
  } else {
    layers.push(line("M821 348L800 309M843 338L838 297M818 418L792 453", white, 8) +
      pill("Sound reaches the wall", 540, 899, 692, gold, 50));
  }
  return layers;
}
