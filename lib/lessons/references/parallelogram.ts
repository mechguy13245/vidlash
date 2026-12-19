import type { ReferenceLesson } from "./types";

export const parallelogram: ReferenceLesson = {
  subjects: "parallelogram",
  title: "From a parallelogram to a rectangle",
  questions: [
    "How do I rearrange a parallelogram into a rectangle?",
    "Why is the area of a parallelogram base times height?",
  ],
  sources: [
    "https://www.open.edu/openlearn/science-maths-technology/mathematics-statistics/geometry/content-section-3.1",
    "https://cms-assets.illustrativemathematics.org/yjno4sr5lehl009lrize185fiifp#page=7",
  ],
  scenes: [
    [
      "Where would you cut?",
      "Can one cut turn this parallelogram into a rectangle? The base spans six units. The top shifts two units right.",
      "Where would you cut this paper parallelogram to make a rectangle? Its base spans six units. The top edge sits three units higher and two units to the right.",
      "core|Parallelogram|Base of 6 units|Top shifted 2 units right",
    ],
    [
      "Corner over the base",
      "Cut straight down three units from the upper left corner. This perpendicular meets the base between its ends.",
      "Only the upper left corner sits directly over the base. Cut straight down three units. This perpendicular meets the base two units from its left end.",
      "core|Upper left corner|Perpendicular cut|3 units high",
    ],
    [
      "Slide the triangle",
      "Slide the left triangle six units right until the slanted edges match.",
      "Slide the left triangle six units to the right without turning it. Its slanted edge fits exactly against the other slanted edge.",
      "flow|Left triangle|Slide 6 units right|Match slanted edges",
    ],
    [
      "Same pieces, same area",
      "The pieces fill a rectangle with no gaps or overlaps. Six times three gives eighteen square units.",
      "The pieces form a rectangle with no gaps or overlaps, so the area stays the same. Six times three gives eighteen square units.",
      "flow|Same pieces|No gaps or overlaps|18 square units",
    ],
    [
      "What if both corners miss?",
      "With a seven-unit shift, both drops miss the base. This cut fails, but area still equals base times perpendicular height.",
      "With a seven-unit shift instead, both drops miss the base. This cut won't work. Extend the base line to measure the perpendicular height. Multiply by the original base length.",
      "flow|7-unit shift|Both drops miss|Base × perpendicular height",
    ],
  ],
};
