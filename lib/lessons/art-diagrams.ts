import type { LessonScene } from "./types";
import { lessonPalette, type LessonPalette } from "./visual-themes";
import { concreteExample } from "./art-examples";
import { demonstration } from "./demonstrations";
import { choices, signs, tracks, numberLine } from "./art-demonstrations";
import { orbitDiagram } from "./art-orbit";
import { fractionDiagram } from "./art-fractions";
import { recipeDiagram } from "./art-recipe";
import { echoDiagram } from "./art-echo";
import { teachingDiagram } from "./art-teaching";
import { parallelogramDiagram } from "./art-parallelogram";
import {
  arrow,
  circle,
  cyan,
  coral,
  gold,
  group,
  ink,
  label,
  line,
  opacity,
  outline,
  path,
  pill,
  rect,
  repeat,
  sparkle,
  white,
} from "./art-tools";

const navy = lessonPalette();
export type DiagramFocus = {
  labels: string[];
  box: [x: number, y: number, width: number, height: number];
  accent: string;
};
export type Artwork = { layers: string[]; palette: LessonPalette; focus?: DiagramFocus[] };
const mark = (d: string) => line(d, ink, 8);
const person = circle(0, -24, 23, ink) + path("M-45 44Q-43 10 0 10Q43 10 45 44Z", ink);
const bulb = mark("M-16 23Q-16 14 -25 4A33 33 0 1 1 25 4Q16 14 16 23ZM-14 38H14M-7 51H7") +
  mark("M0 17V-4M-11 -14L0 -4L11 -14");
const heart = "M0 46C-22 31 -56 10 -56 -17C-56 -36 -42 -48 -27 -48C-13 -48 -4 -40 0 -30C4 -40 13 -48 27 -48C42 -48 56 -36 56 -17C56 10 22 31 0 46Z";
// A bullet, not a symbol: it claims nothing about the label beside it.
const neutral = path("M0 -36L36 0L0 36L-36 0Z", ink);

/** Icons are drawn locally. No model-supplied path data, element names, URLs or CSS. */
function science(text: string, color: string): string | undefined {
  if (/\b(bicycles?|bikes?)\b/i.test(text)) {
    return circle(-36, 22, 21, "none", ink, 7) + circle(36, 22, 21, "none", ink, 7) +
      mark("M-36 22L-16 -13H26L0 22H-36M0 22L-22 -25M-31 -25H-13M36 22L20 -36H36");
  } else if (/\bsearch(?:es|ing)?\b/i.test(text)) {
    return circle(-11, -11, 34, "none", ink, 10) + mark("M14 14L46 46");
  } else if (/\b(?:dogs?|pupp(?:y|ies))\b/i.test(text)) {
    const dog = path("M-27 -39Q-60 -49 -64 0T-35 11ZM27 -39Q60 -49 64 0T35 11Z", ink) +
      path("M-32 -32Q0 -53 32 -32L42 12Q45 42 0 45Q-45 42 -42 12Z", color, ink, 7) +
      path("M-13 9Q0 -1 13 9Q13 21 0 23Q-13 21 -13 9", ink) +
      circle(-18, -7, 6, ink) + circle(18, -7, 6, ink) +
      line("M0 19V25Q-10 33 -17 26M0 25Q10 33 17 26", ink, 5);
    if (!/\btoys?\b/i.test(text)) return dog;
    return dog + line("M0 -36V-9M-6 -29H6M-6 -19H6", ink, 4) +
      path("M-22 39L0 46L22 39V58L0 50L-22 58Z", ink);
  } else if (/\brecognize objects\b/i.test(text)) {
    return mark("M-49 -25V-49H-25M49 -25V-49H25M-49 25V49H-25M49 25V49H25") +
      circle(0, 0, 24, ink);
  } else if (/\blearned patterns\b/i.test(text)) {
    return repeat(3, k => {
      const y = (k - 1) * 41;
      return line(`M-41 -24L0 ${y}L41 0M0 ${y}L-41 24`, ink, 5) + circle(0, y, 11, ink);
    }) + circle(-41, -24, 12, ink) + circle(-41, 24, 12, ink) + circle(41, 0, 12, ink);
  } else if (/\bpredictions?\b/i.test(text)) {
    return path("M-46 -45H3L53 5L5 53L-46 2Z", ink) + circle(-22, -21, 10, color);
  } else if (/\b(?:photos?|photographs?|images?|pictures?)\b/i.test(text)) {
    return rect(-51, -41, 102, 82, 6, "none", ink, 8) + circle(19, -18, 10, ink) +
      mark("M-47 18L-21 -13L5 16L20 7L48 33");
  } else if (/\b(cups?|mugs?|measuring jugs?)\b/i.test(text)) {
    return mark("M-43 -33H25V17Q25 42 -9 42T-43 17ZM27 -20H46Q58 11 27 14M-41 -12H-20M-41 9H-27");
  } else if (/\b(recipes?|ingredients?|food|cooking|cooks?|meals?|servings?|baking|flour|kitchen)\b/i.test(text)) {
    return path("M-56 -4H56Q46 43 1 43Q-47 43 -56 -4Z", ink) + mark("M-28 45H28M15 -9L42 -48M-33 -22Q-40 -30 -32 -43M-9 -22Q-16 -30 -8 -43");
  } else if (/\b(multiply(?:ing)?|multiplication|scaled?|scaling|double|triple|proportional)\b/i.test(text) &&
      !/\b(map|centimeter|kilometer|weight)\w*\b/i.test(text)) {
    return rect(-53, 10, 32, 32, 3, ink) + rect(2, -11, 54, 54, 4, ink) + arrow(-42, -13, -2, -53, ink, 7);
  } else if (/\b(maps?|directions?|routes?|locations?|compass|geograph\w*|latitude|longitude)\b/i.test(text)) {
    return circle(0, 0, 47, "none", ink, 7) + path("M31 -31L10 10L-31 31L-10 -10Z", ink) + circle(0, 0, 6, color);
  } else if (/\bpencils?\b/i.test(text) && /\b(?:in|under) water\b/i.test(text)) {
    // Keep the air segment straight. Below the surface the apparent tip
    // sits higher than the continuation of the dry pencil.
    return path("M-8 -7L27 -50L45 -35L20 -7Z M-8 7H20L-27 32L-37 18Z M-42 21L-32 35L-54 38Z", ink) +
      line("M-55 0H55", ink, 5) + line("M21 -40L38 -26", color, 5);
  } else if (/\bpencils?\b/i.test(text)) {
    return group(
      rect(-57, -16, 82, 32, 4, ink) + line("M-38 -16V16M-25 0H15", color, 5) + path("M31 -16L58 0L31 16Z", ink),
      0, 0, 1, -42,
    );
  } else if (/\b(rulers?|centimet\w*|millimet\w*|measure\w*|lengths?|distances?)\b/i.test(text)) {
    return group(
      rect(-55, -18, 110, 36, 3, "none", ink, 7) + repeat(7, (k) => line(`M${(k - 3) * 14} -15v${k % 2 ? 9 : 15}`, ink, 5)),
      0,
      0,
      1,
      -39,
    );
  } else if (/\b(fractions?|ratios?|denominators?|numerators?|quarters?|thirds?|halves)\b/i.test(text)) {
    return circle(0, 0, 46, "none", ink, 7) + path("M0 0V-46A46 46 0 0 1 46 0Z", ink) + mark("M-45 0H45M0 -45V45");
  } else if (/\b(books?|textbooks?|newspapers?|stories|pages?|printing|reads?|history|library|libraries|manuscripts?)\b/i.test(text)) {
    return mark("M0 -29Q-28 -43 -53 -33V32Q-23 24 0 39Q23 24 53 32V-33Q28 -43 0 -29V39");
  } else if (/\b(letters?|postcards?|postage|mail|envelopes?|emails?|messages?)\b/i.test(text)) {
    return rect(-52, -34, 104, 68, 6, "none", ink, 8) + mark("M-50 -30L0 9L50 -30");
  } else if (/\b(bends?|bent|bending|straight|refraction)\b/i.test(text)) {
    const ends = /\bstraight\b/i.test(text) ? "L42 42" : /\boutward\b/i.test(text) ? "L53 15" : "L12 50";
    return mark("M-42 -42L0 0" + ends) + line("M-52 0H52", ink, 5) + circle(0, 0, 9, ink);
  } else if (/\b(shadows?|lamps?|rays?|flashlights?)\b/i.test(text)) {
    return path("M-44 0L49 -49V49Z", ink) +
      circle(-42, 0, 13, ink) +
      path("M-5 0L54 -26V26Z", color) +
      circle(-5, 0, 14, ink) +
      mark("M50 -23V23");
  } else if (/\b(light|sun\w*|shine|star|daylight|solar)\b/i.test(text)) {
    return circle(0, 0, 26, "none", ink, 8) + repeat(8, (k) => group(mark("M0 -43V-55"), 0, 0, 1, k * 45));
  } else if (/\bpuddles?\b/i.test(text)) {
    const pool = path("M-56 20Q-56 2 -25 2T13 -5Q45 -15 53 10T4 35Q-52 47 -56 20Z", ink) +
      line("M-27 18Q-9 25 9 18", color, 5);
    return /\b(?:mostly empty|smaller|shrinks?)\b/i.test(text)
      ? group(pool, 0, 9, 0.5)
      : pool + path("M-10 -56Q-39 -14 -10 -14T-10 -56Z", ink);
  } else if (/\b(water|rain\w*|precipitation|liquid|melt\w*|oceans?|droplets?|rivers?|ice|condens\w*)\b/i.test(text)) {
    return path("M0 -55C-10 -32 -39 -6 -39 15A39 39 0 0 0 39 15C39 -6 10 -32 0 -55Z", ink) + line("M-19 14Q-16 30 -5 31", color, 7);
  } else if (/\b(plants?|trees?|leaf|leaves|chlorophyll|photosynth\w*|growth|seeds?|crops?|forest\w*)\b/i.test(text)) {
    return path("M-31 34Q-65 -30 43 -47Q55 62 -31 34Z", ink) + line("M-34 36L15 -13", color, 7) + mark("M-31 33L-48 51");
  } else if (/\b(steam|clouds?|air|wind|weather|vapor|atmosphere|evapor\w*|gas)\b/i.test(text)) {
    return path("M-32 32A24 24 0 0 1 -32 -16A33 33 0 0 1 32 -16A24 24 0 0 1 32 32Z", ink);
  } else if (/\b(earth|planet\w*|globe|world\w*|gravity|orbit\w*)\b/i.test(text)) {
    return circle(0, 0, 47, "none", ink, 7) + mark("M0 -47Q-39 0 0 47Q39 0 0 -47M-47 0H47");
  } else if (/\b(hear|hears|heard|hearing|sound\w*|audio|music|vibrat\w*|waves?|frequenc\w*)\b/i.test(text)) {
    // Listed forms only: "heart" and "heartbreak" are not about sound.
    return repeat(7, (k) => {
      const h = [12, 27, 16, 52, 32, 21, 10][k];
      return mark(`M${(k - 3) * 15} -${h}v${2 * h}`);
    });
  } else if (/\b(power\w*|energ\w*|charg\w*|electric\w*|batter\w*|lightning|volt\w*)\b/i.test(text)) {
    return path("M9 -56L-42 9H-7L-15 55L43 -10H10Z", ink, ink, 5);
  } else if (/\b(heat\w*|temperature\w*|cool\w*|hot|cold|warm\w*)\b/i.test(text)) {
    return rect(-13, -52, 26, 75, 13, "none", ink, 8) + circle(0, 29, 21, ink) + mark("M0 -14V25M28 -38H40M28 -15H36");
  } else if (/\b(time\w*|period|delay|seconds|(?:\d+(?:\.\d+)?|one|a|per|each|every|split)[\s-]second\b(?![\s-]+(?:choice|chance|option|step|place|try|time|half|job|opinion|look|thought|home|language))|hours?|years?|minutes?|days?|weeks?|months?)\b/i.test(text)) {
    // "Second" alone is usually ordinal ("Net gain second"); keep the clock for time.
    return circle(0, 0, 47, "none", ink, 8) + mark("M0 -31V3L22 15");
  } else if (
    // "Lost interest" and "shared interests" are not about money.
    /\b(money|costs?|price\w*|income|markets?|sales|revenue|savings?|demand|suppl\w*|profit\w*|(?<!\b(?:lose|loses|lost|losing|loss of|shared|common|mutual|self|special|romantic)[\s-])interest|inflation|tax\w*)\b/i.test(text)
  ) {
    return rect(-47, 10, 23, 36, 4, ink) + rect(-11, -15, 23, 61, 4, ink) + rect(25, -46, 23, 92, 4, ink);
  } else if (
    /\b(computer\w*|code|input|data|output|internet|networks?|server\w*|algorithm\w*|machine\w*|model\w*|email\w*)\b/i.test(text) &&
    !/\b(?:social|support|family|friend\w*|role|moral|dress|honou?r|ethical|personal)[\s-]+(?:networks?|models?|code)\b/i.test(text)
  ) {
    return rect(-49, -39, 98, 66, 9, "none", ink, 8) + mark("M-28 -17L-14 -7L-28 4M0 4H21M0 28V43M-22 45H22");
  } else if (
    /\b(people|humans?|users?|consumers?|population|persons?|children|students?|customers?|patients?|workers?|citizens?|guests?|diners?|families|crowds?|group size)\b/i.test(text)
  ) {
    return person;
  } else if (/\b(atoms?|molecules?|carbon|oxygen|gases|electrons?|(?:chemical|nuclear) reactions?|proteins?|hydrogen|sugar\w*|acid\w*|cells?)\b/i.test(text)) {
    // An "initial reaction" or "emotional reaction" is not chemistry.
    return mark("M-32 27L7 -27L36 28Z") + circle(-32, 27, 19, ink) + circle(7, -27, 21, ink) + circle(36, 28, 15, ink);
  }
}

// Human-topic marks, checked only after every science icon so existing
// lessons keep their drawings. Each list spells out word forms instead of
// open stems: "careless", "helpless" and "homeless" never match.
type Concept = { name: string; words: RegExp; draw: (color: string) => string; loss?: true };
const concepts: Concept[] = [
  {
    name: "grief",
    loss: true,
    words: /\b(?:grie(?:f|fs|ve|ves|ved|ving)|mourn\w*|bereave\w*|heartbreak\w*|heartbroken|heartache\w*|condolences?)\b|\b(?:loss of|losing|lost)\s+(?:a|an|the|your|my|our|their|his|her|someone)(?:\s+\w+)?\s+(?:loved ones?|friends?|partners?|parents?|spouses?|child|children|pets?|husband|wife|mother|father|mom|mum|dad|siblings?|brother|sister|grandparents?|grandmother|grandfather)\b/i,
    draw: color => path(heart, ink) + line("M1 -29L-10 -9L8 5L-5 25", color, 8),
  },
  {
    name: "support",
    words: /\b(?:support|supports|supported|supporting|supportive|help|helps|helped|helping|helpful|comforts|comforted|comforting|assist|assists|assisted|assisting|assistance|reassur\w*|encourag\w*)\b/i,
    draw: color => circle(0, 0, 41, "none", ink, 24) +
      repeat(4, k => group(path("M-11 -55H11V-27H-11Z", color), 0, 0, 1, 45 + k * 90)),
  },
  {
    name: "conversation",
    words: /\b(?:talk|talks|talked|talking|conversations?|chat|chats|chatted|chatting|speak|speaks|speaking|spoke|spoken|discuss|discusses|discussed|discussing|discussions?|dialogues?|listen|listens|listened|listening|tell|tells|telling|told|retell\w*|ask|asks|asked|asking|apolog\w*)\b/i,
    draw: color => rect(-6, -50, 62, 46, 15, "none", ink, 8) + path("M40 -6L50 12L26 -6Z", ink) +
      rect(-56, -18, 70, 50, 15, ink, color, 7) + path("M-42 28L-50 50L-22 30Z", ink) +
      repeat(3, k => circle(-38 + k * 17, 7, 5.5, color)),
  },
  {
    name: "care",
    words: /\b(?:hearts?|care|cares|cared|caring|caregiv\w*|carers?|love|loves|loved|loving|kindness|compassion\w*|affection\w*|empath\w*|feelings?|emotions?|emotional\w*|tenderness|gratitude|grateful|volunteer\w*)\b/i,
    draw: color => path(heart, ink) + line("M-37 -20Q-37 -33 -25 -35", color, 7),
  },
  {
    name: "balance",
    words: /\b(?:balance|balances|balanced|balancing|moderation|trade-?offs?|equilibrium|fairness|justice|weigh|weighs|weighed|weighing)\b/i,
    draw: () => mark("M0 -38V42M-24 46H24M-46 -28H46") + circle(0, -40, 8, ink) +
      line("M-46 -28L-58 6M-46 -28L-34 6M46 -28L34 6M46 -28L58 6", ink, 5) +
      path("M-62 6H-30Q-32 24 -46 24Q-60 24 -62 6Z", ink) + path("M30 6H62Q60 24 46 24Q32 24 30 6Z", ink),
  },
  {
    name: "choice",
    words: /\b(?:choices?|choose|chooses|choosing|chose|chosen|decisions?|decide|decides|decided|deciding|options?|alternatives?|dilemmas?|crossroads)\b/i,
    draw: () => mark("M0 50V10M0 10L-30 -20M0 10L30 -20") + circle(0, 10, 9, ink) +
      path("M-48 -38L-17 -33L-43 -7Z", ink) + path("M48 -38L17 -33L43 -7Z", ink),
  },
  {
    name: "safety",
    words: /\b(?:safe|safely|safer|safety|secure|security|protect|protects|protected|protecting|protection|protective|shield\w*|trust|trusts|trusted|trusting|trustworthy)\b/i,
    draw: color => path("M0 -54L46 -38V-2Q46 34 0 54Q-46 34 -46 -2V-38Z", ink) + path("M0 -38L32 -27V-2Q32 23 0 38Z", color),
  },
  {
    name: "boundary",
    words: /\b(?:boundar(?:y|ies)|limits?|fences?)\b/i,
    draw: color => rect(-58, -12, 116, 13, 4, ink) + rect(-58, 22, 116, 13, 4, ink) +
      repeat(3, k => path(`M${(k - 1) * 38 - 13} 50V-26L${(k - 1) * 38} -46L${(k - 1) * 38 + 13} -26V50Z`, ink, color, 5)),
  },
  {
    name: "connection",
    words: /\b(?:connect|connects|connected|connecting|connection|connections|connectedness|belong|belongs|belonging|togetherness|bonding)\b/i,
    draw: () => group(rect(-52, -17, 60, 34, 17, "none", ink, 10) + rect(-8, -17, 60, 34, 17, "none", ink, 10), 0, 0, 1, -40),
  },
  {
    name: "routine",
    words: /\b(?:routines?|habits?|rituals?|daily)\b/i,
    draw: () => line("M-40 8A40 40 0 0 1 26 -30", ink, 9) + path("M18 -48L46 -30L16 -16Z", ink) +
      line("M40 -8A40 40 0 0 1 -26 30", ink, 9) + path("M-18 48L-46 30L-16 16Z", ink),
  },
  {
    name: "home",
    words: /\b(?:homes?|house|houses|household\w*|housework|chores?)\b/i,
    draw: color => path("M-50 -2L0 -48L50 -2H38V48H-38V-2Z", ink) + rect(-11, 12, 22, 36, 4, color),
  },
  {
    name: "family",
    words: /\b(?:friends?|friendships?|family|relatives?|parents?|grandparents?|grandchild|grandchildren|grandkids?|siblings?|brothers?|sisters?|sons?|daughters?|partners?|spouses?|husbands?|wife|wives|neighbou?rs?|colleagues?|companions?|relationships?)\b/i,
    draw: color => circle(22, -30, 19, ink) + path("M-8 36Q-6 4 22 4Q50 4 52 36Z", ink) +
      circle(-18, -18, 22, ink, color, 6) + path("M-58 50Q-56 14 -18 14Q20 14 22 50Z", ink, color, 6),
  },
  { name: "thought", words: /\b(?:thoughts?|thinking|judg(?:e)?ments?|beliefs?|opinions?|ideas?|mindsets?)\b/i, draw: () => bulb },
  {
    name: "work",
    words: /\b(?:jobs?|careers?|retire|retires|retired|retiring|retirement|employment|employers?|employees?|professions?|occupations?|workplaces?|office)\b/i,
    draw: color => line("M-17 -26V-36Q-17 -44 -9 -44H9Q17 -44 17 -36V-26", ink, 8) + rect(-52, -26, 104, 70, 11, ink) +
      line("M-52 4H52", color, 6) + rect(-9, -4, 18, 16, 4, color),
  },
  { name: "person", words: /^\s*(?:you|yourself|me|myself)\s*$/i, draw: () => person },
];

// A picture of a negated or reversed concept reads as its affirmative:
// a heart beside "Stopping care", a link beside "Lose connection".
const negated = /\b(?:no|not|never|without|cannot|neither|nor|none)\b|n['’]t\b/i;
const reversed = /\b(?:lose|loses|losing|lost|loss|lack\w*|less|stop|stops|stopped|stopping|end|ends|ended|ending|breakups?|broke|broken|fade[ds]?|fading|gone|absent|absence|withdraw\w*|neglect\w*|ignor\w*|lonel\w*|isolat\w*)\b/i;

function findConcept(text: string) {
  const found = concepts.find(({ words }) => words.test(text));
  if (!found || negated.test(text) || (!found.loss && reversed.test(text))) return;
  return found;
}

/** The human-topic mark a label would get when no science icon applies. */
export const conceptName = (text: string) => findConcept(text)?.name;
const concept = (text: string, color: string) => findConcept(text)?.draw(color);
const pictogram = (text: string, color: string) => science(text, color) ?? concept(text, color);

const stepNumber = (i: number) => String(i + 1).padStart(2, "0");

/** Steps of a flow or cycle are numbered; parts of one idea or the two
 * sides of a comparison are not ranked, so they get a neutral mark. */
function symbol(text: string, i: number, x: number, y: number, scale: number, color: string, unmatched: "step" | "neutral" | "idea" = "step", labelAbove = false) {
  const drawn = pictogram(text, color);
  const body = drawn ?? (unmatched === "idea" ? bulb : unmatched === "neutral" ? neutral : label(stepNumber(i), 0, 0, 118, 79, ink));
  // Every step shows its number, so a pictured step never leaves "02" alone.
  // The badge sits on the corner away from the step's label.
  const badge = drawn && unmatched === "step"
    ? group(circle(0, 0, 31, white, ink, 5) + label(stepNumber(i), 0, 0, 46, 34, ink), -62, labelAbove ? 62 : -62)
    : "";
  return group(circle(0, 0, 84, color, ink, 6) + body + badge, x, y, scale);
}

function flow(rows: string[], palette: LessonPalette): Artwork {
  const { fills, text, accents } = palette;
  const step = Math.min(300, 820 / rows.length);
  const top = 540 - (step * (rows.length - 1)) / 2;
  const focus: DiagramFocus[] = rows.map((row, i) => ({
    labels: [row], box: [109, top + step * i - 94, 888, 188], accent: accents[i],
  }));
  const layers = rows.map((row, i) => {
    const y = top + step * i;
    return (
      (i > 0 ? arrow(221, y - step + 76, 221, y - 76, text, 8) : "") +
      line(`M302 ${y}H354`, fills[i], 6) +
      circle(354, y, 8, fills[i]) +
      symbol(row, i, 221, y, 0.82, fills[i]) +
      label(row, 667, y, 550, 62, text, true)
    );
  });
  return { layers, palette, focus };
}

const lengths = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(" ");
function measurement(detail: string) {
  const match = /^([a-z]+|[1-9]\d?)\s*(cm|mm|centimet(?:er|re)s?|millimet(?:er|re)s?)$/i.exec(detail);
  if (!match) return;
  const n = Number(match[1]) || lengths.indexOf(match[1].toLowerCase());
  if (n < 1 || n > 20) return;
  return { n, unit: /^c/i.test(match[2]) ? "cm" : "mm" };
}

// Two lengths need the same origin, scale and unit. Never guess a conversion
// or treat an approximate, fractional or ambiguous label as an exact mark.
function rulers(names: string[], values: number[], unit: string, { fills, accents, text, light }: LessonPalette) {
  const max = Math.max(10, ...values);
  const step = 840 / max;
  const zero = 120;
  return values.map((value, i) => {
    const y = 317 + i * 442;
    const end = zero + value * step;
    return (
      label(names[i], 390, y - 129, 570, 54, text, true) +
      pill(value + " " + unit, 836, y - 129, 220, fills[i], 46) +
      rect(74, y, 932, 135, 17, white) +
      rect(zero, y - 49, end - zero, 35, 6, fills[i]) +
      repeat(max + 1, (j) => {
        const x = zero + j * step;
        const major = j % (max > 12 ? 5 : 1) === 0 || j === value;
        return line(`M${x} ${y}v${major ? 57 : 28}`, ink, 5) +
          (major ? label(String(j), x, y + 94, step - 3, 36, ink) : "");
      }) +
      line(`M${end} ${y - 54}v110`, light ? accents[i] : fills[i], 9)
    );
  });
}

function compare([a, detailA, b, detailB]: string[], palette: LessonPalette): Artwork {
  const { fills, accents, text, rule } = palette;
  const first = measurement(detailA);
  const second = measurement(detailB);
  if (first && second && first.unit === second.unit)
    return { layers: rulers([a, b], [first.n, second.n], first.unit, palette), palette };
  const focus: DiagramFocus[] = [[a, detailA], [b, detailB]].map((labels, i) => ({
    labels, box: [72 + 485 * i, 102, 450, 817], accent: accents[i],
  }));
  const layers = [a, b].map((title, i) => {
    const x = 297 + i * 485;
    const detail = i === 0 ? detailA : detailB;
    // Picture the case itself. A feature may still name a physical
    // phenomenon ("Looks bent"), but never lends a concept to the case:
    // "Detachment" is not drawn as a heart for "Immune to emotional pain".
    const both = title + " " + detail;
    const subject = pictogram(title, fills[i]) || !science(both, fills[i]) ? title : both;
    return (
      (i ? "" : line("M540 187V893", rule, 4) + circle(540, 540, 15, rule)) +
      symbol(subject, i, x, 300, 1.76, fills[i], "neutral") +
      label(title, x, 566, 422, 57, accents[i], true) +
      rect(x - 52, 670, 104, 7, 4, fills[i]) +
      label(detail, x, 794, 406, 54, text, true)
    );
  });
  return { layers, palette, focus };
}

function cycle(rows: string[], { fills, text, rule }: LessonPalette) {
  const count = rows.length;
  const radius = 270;
  const node = (i: number) => {
    const rad = ((i / count) * 2 - 0.5) * Math.PI;
    return [540 + radius * Math.cos(rad), 540 + radius * Math.sin(rad)];
  };
  return rows.map((row, i) => {
    const [x, y] = node(i);
    const [ax, ay] = node(i + 0.51);
    const [bx, by] = node(i + 0.56);
    const upside = y < 540;
    return (
      (i ? "" : circle(540, 540, radius, "none", rule, 5)) +
      group(path("M-18 -22L18 0L-18 22Z", text), ax, ay, 1, (Math.atan2(by - ay, bx - ax) * 180) / Math.PI) +
      symbol(row, i, x, y, 0.92, fills[i], "step", upside) +
      label(row, x, y + (upside ? -143 : count === 3 ? 202 : 143), count === 4 ? 330 : 406, 52, text, true)
    );
  });
}

function core([topic, ...items]: string[], palette: LessonPalette): Artwork {
  const { fills, accents, text } = palette;
  const focus: DiagramFocus[] = [{ labels: [topic], box: [159, 140, 762, 308], accent: accents[0] }];
  const root = rect(184, 165, 712, 258, 129, fills[0]) + label(topic, 540, 294, 598, 72, ink, true);
  const layers = items.map((item, i) => {
    const x = 217 + (646 * i) / (items.length - 1);
    focus.push({ labels: [item], box: [x - 151, 580, 302, 360], accent: accents[i + 1] });
    return line(`M540 423Q540 538 ${x} 642`, fills[i + 1], 7) +
      symbol(item, i, x, 677, 0.87, fills[i + 1], "neutral") +
      label(item, x, 863, 288, 52, text, true);
  });
  return { layers: [root, ...layers], palette, focus };
}

function scale([a, numA, b, numB, unit]: string[], { fills, accents, text }: LessonPalette) {
  const magnitude = Math.max(Number(numA), Number(numB));
  const base = 812;
  return [numA, numB].map((raw, i) => {
    const x = i ? 743 : 337;
    const h = Math.round(500 * (Number(raw) / magnitude));
    return (
      (i ? "" : line(`M118 ${base}H962`, text, 5)) +
      rect(x - 113, base - h, 226, h, 0, fills[i]) +
      label(raw + " " + unit, x, base - h - 74, 386, 55, text, true) +
      label(i ? b : a, x, 905, 378, 52, accents[i], true)
    );
  });
}

// Tangent rays from a point source to the blocker give the extent of the
// shadow. Moving the blocker toward the source visibly widens that gap.
function shadow(close: boolean, dinosaur = false) {
  const x = close ? 412 : 599,
    r = 58,
    source = 206,
    wall = 887,
    y = 384;
  const extent = Math.round(((wall - source) * r) / Math.sqrt((x - source) ** 2 - r ** 2));
  const lamp =
    opacity(0.36, path(`M${source} ${y}L${wall} 91V677Z`, gold)) +
    line(`M${wall} 91V677`, white, 18) +
    rect(86, y - 32, 83, 64, 17, coral) +
    path(`M146 ${y - 32}l55 -37v138l-55 -37Z`, cyan) +
    line(`M202 ${y - 65}v130`, gold, 15);
  const blocker =
    path(`M${x} ${y - r}L${wall} ${y - extent}V${y + extent}L${x} ${y + r}Z`, ink) +
    line(`M${wall} ${y - extent}V${y + extent}`, outline, 18) +
    line(`M${wall} ${y - extent}L${source} ${y}L${wall} ${y + extent}`, gold, 6) +
    (dinosaur ? group(
      path("M-85 -17Q-54 5 -37 -14Q-25 -26 -5 -17L4 -49Q5 -63 29 -58L49 -51V-29H22L29 -4L51 2L49 14L27 11L20 23L30 52L13 56L0 27H-15L-26 56H-42L-35 17Q-67 12 -85 -17Z", coral, ink, 5) +
      circle(20, -47, 5, ink), x, y)
      : circle(x, y, r, coral, ink, 6) + circle(x - 17, y - 17, 11, white));
  return [lamp, blocker];
}

function excerpt(quote: string, y: number, color: string) {
  if (quote.length <= 48) return label(quote, 540, y, 888, 68, color, true);

  // Balance longer passages over three lines without splitting a word.
  const words = quote.split(" ");
  const rows = [];
  for (let remaining = 3; remaining > 1 && words.length > 1; remaining--) {
    const target = words.join(" ").length / remaining;
    let row = words.shift()!;
    while (words.length >= remaining && row.length + (words[0].length + 1) / 2 < target) {
      row += " " + words.shift();
    }
    rows.push(row);
  }
  rows.push(words.join(" "));
  return rows.map((row, i) => label(row, 540, y + (i - (rows.length - 1) / 2) * 66, 888, 54, color)).join("");
}

// Context identifies the lesson topic only. Never borrow examples from a later scene.
function writing(scene: LessonScene, context: string) {
  if (scene.visual || !/["“]/.test(scene.narration)) return;
  const topic = /\b(?:grammar|writing|sentences?|paragraphs?|punctuation|verbs?|nouns?|pronouns?|adjectives?|participles?|active voice|passive voice)\b/i;
  const quoted = /"[^"“”]+"|“[^"“”]+”/g;
  const text = scene.narration.replace(/\s+/g, " ").trim();
  const rest = text.replace(quoted, " ");
  if (/["“”]/.test(rest) || !topic.test(scene.heading + " " + rest + " " + context.replace(quoted, " "))) return;
  const matches = text.match(quoted);
  if (!matches || matches.length > 3) return;
  const examples = matches.map((s) => s.slice(1, -1).trim());
  if (examples.some((s) => !/\p{L}/u.test(s) || s.length > 94 || /\S{24}/.test(s))) return;

  // Only an explicit alternative gets a quiz. Show both options together.
  const quiz = examples.length > 1 && rest.includes("?");
  if (quiz) {
    if (examples.length !== 2 || !/["”]\s*,?\s*or\s*["“]/i.test(text) ||
        !examples.every((s) => s.includes(" ")) || examples[0] === examples[1]) return;
    if (examples.every((s) => s.length <= 38)) return choices(examples);
  }

  const terms = examples.every((s) => !s.includes(" "));
  const step = terms ? 192 : 304;
  const cards = examples.map((example, i) => {
    const y = 540 + (i - (examples.length - 1) / 2) * step;
    if (terms) return pill(matches[i], 540, y, Math.min(960, 256 + 58 * example.length), gold, 84);
    return rect(60, y - 134, 960, 268, 24, white) + rect(60, y - 134, 14, 268, 7, gold) + excerpt(example, y, ink);
  });
  return quiz ? [cards.join("")] : cards;
}

function native(drawing: string | string[]): Artwork {
  return { layers: Array.isArray(drawing) ? drawing : [drawing], palette: navy };
}

/** Leave the spoken words in the captions. Unstructured notes cannot establish a diagram. */
function fallback(scene: LessonScene, index: number, context: string, palette: LessonPalette): Artwork {
  const examples = writing(scene, context);
  if (examples) return native(examples);
  const text = (scene.narration || scene.heading).replace(/\s+/g, " ").trim();
  const echo = echoDiagram(text);
  if (echo) return native(echo);
  const recipe = recipeDiagram(scene);
  if (recipe) return native(recipe);
  const inOrbit = orbitDiagram(text);
  if (inOrbit) return native(inOrbit);
  const { fills, rule } = palette;
  const color = fills[index % fills.length];
  if (/\b(shadows?|lamps?|flashlights?)\b/i.test(text) && /\b(hands?|walls?|blocks?|rays?)\b/i.test(text)) {
    const close = /toward(?:s)? (?:the )?(?:lamp|light)|wider fan|shadow (?:grows|gets bigger)/i.test(text);
    return native(shadow(close).map(layer => group(layer, 0, 146)));
  }
  const orbit = opacity(0.55, circle(540, 540, 336, "none", rule, 4) + circle(540, 540, 277, "none", rule, 4));
  return { palette, layers: [
    orbit + symbol(text, index, 540, 540, 2.72, color, "idea"),
    sparkle(287, 316, 45, color) + sparkle(841, 682, 45, fills[1]),
  ] };
}

export function diagramArtwork(scene: LessonScene, index: number, context: string, palette = navy): Artwork {
  // Illustrated demonstrations keep their own backdrop and paint where it
  // carries meaning or where labels were laid out for that exact backdrop.
  const themed = (layers: string[]) => ({ layers, palette });
  const geometry = parallelogramDiagram(scene, index);
  if (geometry) return native(geometry);
  const [kind, ...parts] = scene.visual.split("|").map((s) => s.trim());
  if (parts.every((p) => p.length > 0 && p.length <= 38)) {
    const teaching = teachingDiagram(kind, parts, palette);
    if (teaching) return kind === "pizza" ? themed(teaching) : native(teaching);
    const demo = demonstration(kind, parts);
    if (demo?.kind === "choice") return native(choices(demo.options));
    if (demo?.kind === "contrast") return native(signs(demo.word));
    if (demo?.kind === "perspective") return native(tracks());
    if (demo?.kind === "numberline") return native(numberLine(demo.points));
    if (demo?.kind === "shadow") {
      return native([...shadow(demo.close, /\bdinosaur\b/i.test(context || scene.narration)), label(demo.close ? "Closer to the lamp" : "Farther from the lamp", 540, 845, 900, 64, white, true)]);
    }
    if (kind === "fraction") {
      const drawing = fractionDiagram(parts, palette);
      if (drawing) return themed(drawing);
    }
    if (["flow", "core", "compare"].includes(kind) && !scene.narration.includes("?")) {
      if (/\bdinosaur\b/i.test(context) && /\blamp\b/i.test(context) && /\bwall\b/i.test(context) &&
        /\b(?:stay put|stay still|stay fixed)\b/i.test(scene.narration) && /\btoy\b/i.test(scene.narration)) {
        return native([...shadow(false, true), label("Only the toy moves", 540, 847, 899, 66, white, true)]);
      }
      const example = concreteExample(scene);
      if (example) return native(example);
      const orbital = orbitDiagram(scene.narration);
      if (orbital) return native(orbital);
    }
    if (kind === "flow" && parts.length >= 2 && parts.length <= 4) return flow(parts, palette);
    if (kind === "compare" && parts.length === 4) return compare(parts, palette);
    if (kind === "cycle" && parts.length >= 3 && parts.length <= 4) return themed(cycle(parts, palette));
    if (kind === "core" && parts.length >= 3 && parts.length <= 4) return core(parts, palette);
    if (
      kind === "scale" &&
      parts.length === 5 &&
      [parts[1], parts[3]].every((v) => /^\d{1,10}(?:\.\d{1,6})?$/.test(v)) &&
      Math.max(Number(parts[1]), Number(parts[3])) > 0
    )
      return themed(scale(parts, palette));
  }
  return fallback(scene, index, context, palette);
}

export function diagram(scene: LessonScene, index = 0, context = "") {
  return diagramArtwork(scene, index, context).layers;
}
