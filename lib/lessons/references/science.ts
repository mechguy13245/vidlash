import type { ReferenceLesson } from "./types";

export const science: ReferenceLesson[] = [
  {
    subjects: "evaporation evaporate evaporating evaporates drying evaporated",
    title: "Where does the water go?",
    questions: ["How does evaporation work?", "Why do wet clothes dry in the shade?"],
    sources: [
      "https://www.usgs.gov/water-science-school/science/evaporation-and-water-cycle",
      "https://www.acs.org/content/dam/acsorg/education/k-8/inquiry-in-action/fifth-grade/g5-l1.4-bkgd.pdf",
    ],
    scenes: [
      [
        "The shrinking drop",
        "Leave a drop of water on a clean plate. How does it disappear?",
        "Put a drop of water on a clean plate. Leave it on a table in a dry room. The drop slowly shrinks. Where does the water go?",
        "flow|Water drop|Smaller drop|Dry plate",
      ],
      [
        "Moving molecules",
        "Water is made of tiny moving particles called molecules. Some move faster than others.",
        "Look closely and the drop seems still. Yet the tiny particles that make up the water, called molecules, keep moving at different speeds.",
        "core|Liquid water|Faster molecules|Slower molecules",
      ],
      [
        "An escape route",
        "At the surface, some molecules move fast enough to escape into the air.",
        "Other water molecules pull on each one. At the surface, a molecule moving fast enough can break away from those neighbors and enter the air.",
        "flow|Fast molecule|Leaves the surface|Enters the air",
      ],
      [
        "Invisible water",
        "This change is evaporation. The water mixes with air as invisible water vapor.",
        "We call that change from liquid to gas evaporation. The water is still there, mixed with the air as a gas called water vapor. It's invisible.",
        "compare|On the plate|Liquid water|In the air|Water vapor",
      ],
      [
        "No boiling needed",
        "Even cool water evaporates. That's how a damp shirt can dry in the shade.",
        "Warm water usually evaporates faster, but even cool water loses molecules this way. That explains how a damp shirt can dry in the shade without ever boiling.",
        "flow|Damp shirt|Water evaporates|Dry shirt",
      ],
    ],
  },
  {
    subjects: "timbre flute violin overtones harmonics pitch fundamental",
    title: "One note, two different sounds",
    questions: ["What is timbre in music?", "Why can we tell instruments apart by ear?"],
    sources: [
      "https://www.phys.unsw.edu.au/jw/sound.spectrum.html",
      "https://www.phys.unsw.edu.au/jw/how.html",
      "https://newt.phys.unsw.edu.au/jw/fluteacoustics.html",
      "https://newt.phys.unsw.edu.au/jw/violintro.html",
    ],
    scenes: [
      [
        "A listening puzzle",
        "A flute and a violin play the same note equally loudly. Which is which?",
        "A flute and a violin play the same note equally loudly. With your eyes closed, can you tell them apart?",
        "compare|Flute|Same note|Violin|Same note",
      ],
      [
        "Matching pitch",
        "Their pitch matches because they share a basic vibration rate, the fundamental frequency.",
        "Both play the note A at four hundred forty vibrations per second. That basic rate, the fundamental frequency, gives them matching pitches.",
        "compare|Flute|440 Hz|Violin|440 Hz",
      ],
      [
        "Making the sound",
        "Air vibrates inside the flute. A violin string shakes the bridge and body.",
        "The flute player sets air vibrating inside a tube. On the violin, a vibrating string passes its motion through the bridge to the body.",
        "compare|Flute|Air in a tube|Violin|String and body",
      ],
      [
        "Hearing the mix",
        "Both produce higher tones called overtones, mixed together at different strengths.",
        "Both produce higher tones called overtones. One may have a strong overtone at twice the basic rate, the other a weaker one.",
        "core|A musical note|Fundamental|Overtones",
      ],
      [
        "The first instant",
        "Listen to how each note begins. Those opening sounds give clues too.",
        "Listen to the first instant of each note. How quickly the sound builds and how its overtones change give you more clues.",
        "flow|Note begins|Sound builds|Note settles",
      ],
      [
        "A sound's character",
        "Those clues shape timbre, the sound quality that helps you recognize an instrument.",
        "We call that distinctive sound quality timbre. Next time two instruments play the same tune, listen for the opening sound and the mix of tones.",
        "core|Timbre|Tone mixture|How the note starts",
      ],
    ],
  },
  {
    subjects: "refraction refracted underwater pencil optics lenses",
    title: "The pencil that looks bent",
    questions: ["What is refraction?", "Why do objects underwater look closer to the surface?"],
    sources: [
      "https://openstax.org/books/university-physics-volume-3/pages/2-3-images-formed-by-refraction",
      "https://openstax.org/books/university-physics-volume-3/pages/1-3-refraction",
    ],
    scenes: [
      [
        "A surprising bend",
        "Dip a straight pencil into water. Look down from one side. See the bend?",
        "Rest a pencil at a slant in a bowl of water. Look down through the surface from one side. The pencil seems to bend at the waterline.",
        "compare|Dry pencil|Looks straight|In water|Looks bent",
      ],
      [
        "Follow the light",
        "Light from the pencil tip travels more slowly through water than through air.",
        "To see the tip, light has to travel from the tip through water and then through air to reach your eye. Light travels faster in air.",
        "flow|Pencil tip|Water|Air|Eye",
      ],
      [
        "Changing direction",
        "Rays crossing into air at a slant change direction. That bending is called refraction.",
        "Watch a ray that crosses the surface at a slant. As it speeds up into the air, its direction changes. We call this bending of light refraction.",
        "flow|Slanting ray|Water meets air|Ray bends",
      ],
      [
        "The apparent tip",
        "Trace those rays straight backward from your eye. The tip seems higher than it is.",
        "Imagine drawing straight lines backward along the rays reaching your eye. They point to a spot closer to the surface than the tip's actual position.",
        "compare|Actual tip|Deeper|Apparent tip|Shallower",
      ],
      [
        "Back in line",
        "The underwater image shifts. Lift the pencil out and it looks straight again.",
        "That shift makes the underwater part look out of line with the rest. Lift the pencil out. It's still straight. The light changed direction at the surface.",
        "compare|Pencil|Stays straight|Light path|Changes direction",
      ],
    ],
  },
  {
    subjects: "rolling wheel wheels resistance carpet friction",
    title: "Why a soft floor slows a wheel",
    questions: ["What is rolling resistance?", "Why is it harder to roll a cart over carpet?"],
    sources: [
      "https://openstax.org/books/university-physics-volume-1/pages/11-1-rolling-motion",
      "https://emichels.physics.ucsd.edu/FunkyMechanicsConcepts.pdf#page=32",
      "https://repository.gatech.edu/bitstreams/d35d7d6e-2449-41cb-9397-83b0535dfbac/download#page=137",
    ],
    scenes: [
      [
        "Race the same car",
        "Roll a toy car equally fast onto tile and thick carpet. Which trip lasts longer?",
        "Imagine a toy car rolling onto level tile. Try again on thick carpet with the same car and the same starting speed. Which trip lasts longer?",
        "compare|Tile|Same starting speed|Carpet|Same starting speed",
      ],
      [
        "Watch a wheel",
        "A wheel can roll without sliding. On carpet, it presses down the fibers.",
        "Watch a wheel turn. It can roll without sliding across the floor. On carpet, the wheel presses down the soft fibers as it rolls over them.",
        "flow|Wheel rolls|Fibers bend|Wheel moves on",
      ],
      [
        "Where energy goes",
        "Bending the fibers takes energy. They give back only part as they spring up.",
        "Each patch of carpet takes energy to bend. The fibers spring back, but they return only part of that energy to the car. Some becomes heat.",
        "flow|Moving car|Bending fibers|Some energy to heat",
      ],
      [
        "Rolling resistance",
        "This loss slows the car. Hard tile bends much less, so rolling resistance is lower.",
        "We call the force opposing this motion rolling resistance. Under a small wheel, hard tile changes shape far less than carpet. That usually means less rolling resistance.",
        "compare|Thick carpet|More resistance|Hard tile|Less resistance",
      ],
      [
        "The longer ride",
        "On tile, the car loses speed more slowly and usually rolls farther.",
        "The tile gives the car no extra push. The car simply loses speed more slowly. Now predict where a loaded cart will be easier to roll.",
        "flow|Less resistance|Slower speed loss|Longer roll",
      ],
    ],
  },
  {
    subjects: "moon lunar crescent eclipse phases",
    title: "What makes a crescent Moon?",
    questions: ["What causes the phases of the Moon?", "How is a lunar eclipse different from a Moon phase?"],
    sources: [
      "https://science.nasa.gov/moon/moon-phases/",
      "https://science.nasa.gov/moon/top-moon-questions/",
      "https://science.nasa.gov/moon/eclipses/",
    ],
    scenes: [
      [
        "A changing shape",
        "How does a growing crescent become a full Moon?",
        "Imagine spotting a thin crescent Moon after sunset. About two weeks later, you see a bright, round disk. What changed up there?",
        "flow|Waxing crescent|First quarter|Full Moon",
      ],
      [
        "A sunlit half",
        "The Moon reflects sunlight. Normally, the Sun lights half of it.",
        "The Moon shines by reflecting sunlight. Picture a ball beside a lamp. Normally, the half of the Moon facing the Sun is lit.",
        "compare|Toward the Sun|Daytime|Away from the Sun|Nighttime",
      ],
      [
        "Our changing view",
        "As it orbits Earth, we see different amounts of that sunlit half.",
        "As the Moon travels around Earth, we look at that lit half from different angles. The portion we can see gives us each phase.",
        "flow|Moon moves|Viewing angle changes|Phase changes",
      ],
      [
        "A bright sliver",
        "Just after new Moon, only a sliver of the lit side faces us.",
        "At new Moon the lit side faces away from us. A few days later, we can see a thin slice of it, a waxing crescent.",
        "compare|New Moon|Lit face hidden|Waxing crescent|Slim lit edge",
      ],
      [
        "A full disk",
        "At full Moon, we see nearly the whole sunlit half.",
        "By full Moon, the Moon is on the opposite side of Earth from the Sun. We see nearly the entire sunlit half.",
        "compare|Crescent|Small lit part|Full Moon|Bright disk",
      ],
      [
        "Earth's shadow",
        "Earth's shadow causes a lunar eclipse. Ordinary phases come from our changing view.",
        "Sometimes the full Moon passes through Earth's shadow. That's a lunar eclipse. The ordinary monthly phases happen because our view of the lit half changes.",
        "compare|Ordinary phases|Viewing angle|Lunar eclipse|Earth's shadow",
      ],
    ],
  },
];
