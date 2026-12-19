import { EXAMPLES, type Lesson } from "./types";

type Example = {
  title: string;
  key: string;
  source: string;
  // Each shot has a short voiceover and an expanded explanation.
  shots: [string, string, string][];
};

const topics: Example[] = [
  {
    title: "How rainbows form",
    key: "rainbow",
    source: "https://weather.metoffice.gov.uk/learn-about/weather/optical-effects/rainbows",
    shots: [
      [
        "Find the sun",
        "To spot a rainbow, look toward rain with the sun behind you.",
        "Picture a shower just as the clouds break. Where should you look for a rainbow? Face the rain with the sun behind you.",
      ],
      [
        "Hidden colors",
        "Sunlight looks white, but it contains a whole range of colors.",
        "The sunlight passing over your shoulder looks white. Many different colors travel together in that beam, all the way to a falling drop.",
      ],
      [
        "A bend in the light",
        "As light enters a drop, violet bends more than red.",
        "Follow the beam into the water. The light slows and bends. Violet light bends a little more than red, so the colors start to separate.",
      ],
      [
        "The bounce",
        "Some light bounces off the back inside the drop and bends again on its way out.",
        "Some of the light reaches the back of the drop and reflects inside it. As it escapes into air, it bends again. The colors spread farther apart.",
      ],
      [
        "One eye, many drops",
        "Different drops send different colors toward your eyes.",
        "A drop high in the sky sends red toward your eye. Violet from that drop misses you. You see violet from drops a little lower.",
      ],
      [
        "An arc of color",
        "Together, drops at just the right angles trace a bright arc.",
        "The drops at each of those angles line up in a circle around the point opposite the sun. From the ground you usually see just an arc.",
      ],
    ],
  },
  {
    title: "Why thunder comes later",
    key: "thunder",
    source: "https://www.weather.gov/safety/lightning-science-thunder",
    shots: [
      [
        "Flash, then boom",
        "You see lightning through a window. Why does thunder arrive later?",
        "You see a flash through a window. Several seconds pass before the room rattles. Did the storm wait to make a sound?",
      ],
      [
        "A burst of heat",
        "The lightning bolt heats a narrow path of air almost instantly.",
        "The flash and the sound begin together. As an electric current races along the lightning channel, it heats the surrounding air in a tiny fraction of a second.",
      ],
      [
        "A wave of sound",
        "That hot air suddenly expands, sending out the sound we call thunder.",
        "That hot air expands so quickly that it pushes hard against the cooler air around it. The pressure wave travels outward as thunder.",
      ],
      [
        "Two speeds",
        "Light races to your eyes. Sound travels much more slowly through air.",
        "Light travels so fast that the flash reaches your eyes almost at once. The sound wave has to travel through the air at a much slower speed.",
      ],
      [
        "Count the seconds",
        "Sound takes about three seconds to travel one kilometer.",
        "In ordinary air, sound covers roughly a third of a kilometer every second. A gap of about three seconds puts the nearest part of that flash roughly a kilometer away.",
      ],
      [
        "Read the gap",
        "A longer gap means a more distant flash. Stay indoors during storms.",
        "A longer pause means that sound traveled farther. Even a distant rumble is a reason to stay safely indoors until the storm has passed.",
      ],
    ],
  },
  {
    title: "Why metal feels colder",
    key: "heat",
    source: "https://van.physics.illinois.edu/ask/listing/44029",
    shots: [
      [
        "Two spoons",
        "Touch a metal spoon and a wooden spoon. Which feels colder?",
        "Imagine two spoons on a kitchen counter. One is metal and the other is wood. The metal one feels colder. What would a thermometer say?",
      ],
      [
        "Same temperature",
        "After hours in the same room, both can be at the same temperature.",
        "Leave them side by side overnight, away from sunlight and heaters. Both settle at room temperature. A thermometer gives the same reading for each.",
      ],
      [
        "A warm hand",
        "Your fingers are warmer, so heat flows out of them into each spoon.",
        "Your hand is warmer than either spoon. When your skin touches a cooler object, energy moves from your hand into that object as heat.",
      ],
      [
        "Metal moves heat",
        "Metal carries heat away quickly. Your skin cools fast.",
        "Metal conducts heat well. It carries energy away from the spot you touch, so more heat can leave your skin. Your fingertips cool quickly.",
      ],
      [
        "Wood slows it down",
        "Wood carries heat away slowly, so your fingers stay warmer.",
        "Wood conducts heat slowly. The small patch under your finger warms up, slowing the flow of heat. Your skin stays warmer, and you feel the difference.",
      ],
      [
        "Tile or rug?",
        "A cool tile feels colder than a rug for the same reason.",
        "Now predict how a tile floor and a rug will feel under bare feet in a cool room. The tile draws heat away faster, so it feels colder.",
      ],
    ],
  },
  {
    title: "What makes bread rise?",
    key: "bread",
    source: "https://www.exploratorium.edu/explore/cooking/bread-science",
    shots: [
      [
        "A growing loaf",
        "How does a lump of wheat dough grow into a fluffy loaf?",
        "A baker sets a small ball of dough in a bowl. An hour later it fills the bowl. Where did all that extra volume come from?",
      ],
      [
        "Meet yeast",
        "Tiny living cells called yeast feed on sugars in the dough.",
        "Inside that dough are tiny living cells called yeast. They feed on sugars, including sugars released as enzymes break down some of the flour's starch.",
      ],
      [
        "Bubbles of gas",
        "As yeast breaks down sugar, it releases carbon dioxide gas.",
        "As the yeast breaks down sugar, it releases a gas called carbon dioxide. That gas moves into tiny air pockets mixed into the dough.",
      ],
      [
        "A stretchy net",
        "Wheat proteins form a stretchy network called gluten that traps the gas.",
        "What keeps the gas inside? When you mix wheat flour and water, proteins form a stretchy network called gluten. Kneading helps develop that network.",
      ],
      [
        "Dough expands",
        "The bubbles grow like tiny balloons, stretching the dough around them.",
        "Gluten holds gas inside the dough. As more gas collects, the pockets inflate like little balloons, pushing the dough outward and upward.",
      ],
      [
        "A lasting shape",
        "Baking sets the loaf. Slice it and you can see those pockets.",
        "In the oven, the pockets expand a little more before heat firms up the dough around them. Slice the cooled bread and look for the holes left behind.",
      ],
    ],
  },
];

export function sampleLesson(index: number, duration: 30 | 60): Lesson {
  const topic = topics[index];
  return {
    mode: "sample",
    title: topic.title,
    sources: [topic.source],
    scenes: topic.shots.map(([heading, short, long], i) => ({
      heading,
      narration: duration === 30 ? short : long,
      visual: topic.key + "|" + (i + 1),
    })),
  };
}

// Only exact examples and known paraphrases qualify. Don't treat a keyword in
// a different question (e.g. "Why is a double rainbow reversed?") as a match.
const aliases = [
  ["what makes rainbows", "why do rainbows form", "how rainbows form", "how does a rainbow form", "rainbows"],
  ["why does thunder come after lightning", "why is lightning faster than thunder"],
  ["why does metal feel colder than wood", "why do metal and wood feel different"],
  ["why does bread rise", "how does yeast make bread rise"],
];
export function sampleIndex(prompt: string) {
  const q = prompt
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, "")
    .replace(/\s+/g, " ");
  return EXAMPLES.findIndex((e, i) => [e.slice(0, -1).toLowerCase(), ...aliases[i]].includes(q));
}
export function sampleRevision(parent: Lesson, instruction: string) {
  const index = topics.findIndex((x) => parent.mode === "sample" && x.title === parent.title);
  if (index === -1) return;
  if (
    /^(?:make (?:it|this) |explain it )?(?:shorter|simpler|short|simple|more concise)[.!]?$/i.test(
      instruction,
    )
  ) {
    if (parent.scenes.length <= 4) return;
    const lesson = sampleLesson(index, 30);
    if (JSON.stringify(parent.scenes) === JSON.stringify(lesson.scenes)) {
      lesson.scenes = lesson.scenes.slice(1, 5);
    }
    return lesson;
  }
  if (/^(?:make (?:it|this) )?(?:longer|slower|more detailed|more detail)[.!]?$/i.test(instruction)) {
    return sampleLesson(index, 60);
  }
}
