import "server-only";
import { EXAMPLES, type Lesson } from "../types";
import { sampleLesson } from "../samples";
import { collection, referenceLesson } from "./index";

// Keep matching local. Index only the public teaching materials. Two or
// more distinctive terms must favor one document over the alternatives.
const stop = new Set(
  "that this what from these those with into about without where which when does than more have each look example lesson video begin explain work tell their both while they them why make gives could might would your simple same one every need will some such many after before first also much very most different because there another were take using language show understand imagine even through only then like uses them called picture change happens often second third four five three eight seven smaller larger higher make makes work help keep open best common much longer other never very half local become cause take move turn turns look easier".split(
    " ",
  ),
);
function terms(text: string) {
  return new Set(
    (text.toLowerCase().match(/[a-z]{4,}/g) ?? [])
      .filter((word) => !stop.has(word))
      .map((word) =>
        word.length >= 6 && word.endsWith("ies")
          ? word.slice(0, -3) + "y"
          : word.length >= 5 && !word.endsWith("ss")
            ? word.replace(/s$/, "")
            : word,
      ),
  );
}

function document(lesson: Lesson, topics: string[], subjects: string) {
  const headings = terms(
    [lesson.title, subjects, ...topics, ...lesson.scenes.map((s) => s.heading)].join(" "),
  );
  const body = terms(lesson.scenes.map((s) => s.narration).join(" "));
  return { lesson, headings, subjects: terms(subjects), all: new Set([...headings, ...body]) };
}

const sampleSubjects = [
  "rainbow rainbows sunlight raindrops spectrum",
  "thunder lightning thunderstorm",
  "temperature colder metal insulation conductor",
  "bread dough yeast gluten",
];
const docs = [
  ...EXAMPLES.map((topic, i) => document(sampleLesson(i, 60), [topic], sampleSubjects[i])),
  ...collection.flatMap(({ lessons }) =>
    lessons.map((entry) =>
      document(referenceLesson(entry.questions[0], 60)!, entry.questions, entry.subjects),
    ),
  ),
];
const frequency = new Map<string, number>();
for (const doc of docs) for (const word of doc.all) frequency.set(word, (frequency.get(word) ?? 0) + 1);

export function findReading(question: string, fromDraft = false): Lesson | undefined {
  const words = terms(question);
  const ranked = docs
    .map(({ lesson, headings, subjects, all }) => {
      // Drafts are longer than questions. A coincidental match on shared
      // vocabulary in the paragraphs is too weak to establish relevance.
      const topical = [...subjects].some((word) => words.has(word));
      let score = 0,
        hits = 0,
        specific = 0;
      for (const word of words) {
        if (!all.has(word)) continue;
        const count = frequency.get(word)!;
        if (count > 4) continue;
        hits++;
        if (count === 1) specific++;
        score += Math.log((docs.length + 1) / count) * (headings.has(word) ? 1.6 : 1);
      }
      return { lesson, score, hits, specific, topical };
    })
    .sort((a, b) => b.score - a.score);
  const best = ranked[0];
  if (
    best.topical &&
    best.hits >= (fromDraft ? 3 : 2) &&
    best.specific &&
    best.score >= 6.1 &&
    best.score >= ranked[1].score * 1.5
  )
    return best.lesson;
}

export function preparedVersion(reading: Lesson, duration: 30 | 60) {
  const entry = collection.flatMap((group) => group.lessons).find((entry) => entry.title === reading.title);
  const lesson = entry ? referenceLesson(entry.questions[0], duration) : undefined;
  if (lesson) return lesson;
  const example = EXAMPLES.findIndex((_, i) => sampleLesson(i, 60).title === reading.title);
  if (example >= 0) return sampleLesson(example, duration);
}

export function readingContext(lesson: Lesson) {
  return (
    "Optional background. Its examples are unrelated to the learner’s personal data. Ask for clarification if material is missing. Keep only relevant facts and their qualifications.\n" +
    lesson.scenes.map((s) => s.narration).join(" ")
  );
}
