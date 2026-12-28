import { riverFilm } from "./motion-river";
import { sceneArtwork } from "./art";
import { circle, group, label, line, opacity, path, rect } from "./art-tools";
import { captionPages } from "./captions";
import type { Cue, Voice } from "./media-speech";
import { spokenBeats } from "./motion-focus";
import { phoneStory } from "./motion-phone";
import type { Lesson, StoryBeat } from "./types";
import { validateStoryPlan } from "./types";
import { lessonPalette, type LessonPalette } from "./visual-themes";

type Draw = (frame: number) => string;
type Clock = Pick<Voice, "frames" | "cues" | "words">;
type Pose = { x: number; y: number; size: number };
const WIDE = { x: 540, y: 556, size: 1 };
const DETAIL = { x: 540, y: 514, size: 1.17 };
const INK = "#1d2532";
const tokens = (text: string): string[] => text.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const bounded = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));
const ease = (n: number) => {
  const t = bounded(n, 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function blend(a: Pose, b: Pose, t: number): Pose {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), size: lerp(a.size, b.size, t) };
}

function cueWords(voice: Clock) {
  return voice.words?.length ? voice.words : captionPages(voice, "classic").flatMap(page => page.tokens);
}

function timedTokens(words: Cue[]) {
  return words.flatMap(word => tokens(word.text).map(value => ({ value, frame: word.start })));
}

function phraseAt(words: ReturnType<typeof timedTokens>, phrase: string[], after: number) {
  return words.findIndex((_, i) => i >= after && phrase.every((word, k) => words[i + k]?.value === word));
}

// These silhouettes use a closed palette and fixed geometry. An unfamiliar
// subject gets a presenter, keeping the factual content in the lesson labels.
function prop(subject: string, fill: string, second: string) {
  const terms = tokens(subject);
  const has = (...words: string[]) => words.some(word => terms.includes(word));
  const thick = (d: string, color = INK) => line(d, color, 12);
  if (has("phone", "smartphone", "mobile")) return {
    shape: rect(-102, -160, 204, 320, 31, INK) +
      rect(-86, -144, 172, 277, 20, fill) +
      rect(-57, -79, 113, 57, 12, second) + rect(-41, -1, 98, 43, 11, "#fff9ef") +
      thick("M-23 145H23", "#fff9ef"),
    floor: 170,
  };
  if (has("cup", "mug", "jug", "beaker", "glass")) return {
    shape: path("M-133 -106H106L85 91Q78 121 40 128H-61Q-101 124 -108 88Z", fill, INK, 12) +
      path("M102 -56H132C190 -56 180 37 143 49L94 65", "none", INK, 13) +
      line("M-132 -106Q-13 -132 106 -106Q-13 -75 -132 -106", INK, 9) +
      thick("M-83 -59L-68 61", "#fff9ef"),
    floor: 136,
  };
  if (has("book", "notebook", "page")) return {
    shape: path("M-161 -104Q-70 -128 0 -73Q70 -128 161 -104V89Q70 65 0 121Q-70 65 -161 89Z", fill, INK, 12) +
      thick("M0 -72V116M-125 -53Q-76 -64 -30 -36M-125 -11Q-76 -22 -30 6M30 -36Q76 -64 125 -53M30 6Q76 -22 125 -11"),
    floor: 125,
  };
  if (has("lamp", "lightbulb", "bulb")) return {
    shape: path("M-54 1Q-96 -30 -96 -84A96 96 0 1 1 96 -84Q96 -30 54 1L47 59H-47Z", fill, INK, 12) +
      thick("M-46 83H46M-30 107H30M0 48V-25M-29 -54L0 -25L29 -54"),
    floor: 116,
  };
  if (has("straw", "tube")) return {
    shape: group(rect(-37, -163, 74, 326, 28, fill, INK, 12) +
      path("M4 -135H22V130Q22 151 4 151Z", second) +
      line("M-21 -141Q0 -154 21 -141", INK, 7), 0, 0, 1, 18),
    floor: 174,
  };
  if (has("drop", "droplet", "raindrop")) return {
    shape: path("M0 -149C-14 -108 -117 -4 -117 46A117 117 0 0 0 117 46C117 -4 14 -108 0 -149Z", fill, INK, 12) +
      line("M-68 17Q-91 69 -45 104", "#fff9ef", 17),
    floor: 168,
  };
  if (has("wheel", "tire", "tyre", "coin", "disk", "disc")) return {
    shape: circle(0, 0, 140, fill, INK, 12) + circle(0, 0, 109, second, INK, 9) +
      circle(0, 0, 37, fill, INK, 9) + line("M-68 -66A95 95 0 0 1 0 -95", "#fff9ef", 15),
    floor: 149,
  };
  if (has("ball", "marble", "sphere")) return {
    shape: circle(0, 0, 133, fill, INK, 12) +
      path("M129 -28A133 133 0 0 1 -121 55Q24 143 129 -28Z", second) +
      line("M-106 -31Q-83 -88 -27 -99", "#fff9ef", 16),
    floor: 142,
  };
  if (has("cloud", "clouds")) return {
    shape: path("M-110 96A57 57 0 0 1 -141 -10Q-146 -89 -69 -98Q-13 -164 48 -103Q118 -118 134 -36A69 69 0 0 1 130 96Z", fill, INK, 12) +
      line("M-94 -19Q-84 -57 -45 -51Q-12 -92 24 -76", "#fff9ef", 13),
    floor: 115,
  };
  if (has("seed", "sprout", "bean", "pit")) return {
    shape: path("M-133 51Q-120 -65 33 -112Q97 -109 122 -74Q157 21 77 77Q18 119 -53 117Q-124 111 -133 51Z", fill, INK, 12) +
      line("M-108 77Q-23 12 59 -22", INK, 10) + line("M-96 28Q-44 -51 27 -62", second, 15),
    floor: 122,
  };
  if (has("thermos", "flask", "bottle")) return {
    shape: rect(-67, -169, 134, 65, 14, second, INK, 11) +
      rect(-85, -116, 170, 279, 38, fill, INK, 12) +
      rect(-85, -64, 170, 151, 6, second, INK, 9) +
      line("M-40 -37V52", "#fff9ef", 12),
    floor: 170,
  };
}

// A narrator can follow an abstract argument without pretending an
// arbitrary icon represents the subject. The gaze follows each comparison.
function presenter(pose: Pose, palette: LessonPalette, glance: number) {
  const skin = "#d78a65", shirt = palette.fills[1], paper = "#fffaec";
  const eyes = [-52, 52].map(x =>
    circle(x, -46, 35, paper, INK, 6) +
    circle(x + 11 * glance, -41, 14, INK) +
    circle(x + 11 * glance + 4, -46, 4, paper)).join("");
  const head = circle(-94, -155, 60, INK) + circle(0, -69, 135, INK) +
    circle(-107, -15, 26, skin, INK, 6) +
    path("M-103 -94Q-37 -93 8 -157Q36 -107 104 -95V-16Q103 68 5 76Q-94 65 -103 -22Z", skin, INK, 7) +
    eyes + line("M-16 -48H16 M-22 26Q0 39 22 26", INK, 6) +
    circle(-106, 11, 15, "none", "#ffcb58", 8);
  const body = path("M-183 216Q-164 61 -63 53Q-5 121 63 53Q156 72 183 216Z", shirt, INK, 8) +
    line("M-100 148V210M100 148V210", INK, 7);
  const notes = path("M-141 110Q-45 104 0 136Q51 104 141 110L119 229Q54 222 0 242Q-55 222 -119 229Z", paper, INK, 7) +
    line("M0 136V234 M-101 146L-40 158 M-98 177L-37 187 M101 146L40 158", INK, 6) +
    circle(-134, 188, 27, skin, INK, 6) + circle(134, 188, 27, skin, INK, 6);
  return group(body + group(head, 0, 0, 1, glance * 4) + notes, pose.x, pose.y + 20, pose.size);
}

function stage(subject: string, palette: LessonPalette) {
  const { background, center, rule, text, fills, accents } = palette;
  const object = prop(subject, fills[0], fills[1]);
  const plate = rect(0, 0, 1080, 1396, 0, background) +
    path("M0 0H1080V924H0Z", center) +
    opacity(.34, line("M0 805H1080M0 936H1080M56 1000H1024", rule, 3));
  const subjectAt = ({ x, y, size }: Pose, glance = 0) => {
    if (!object) return presenter({ x, y, size }, palette, glance);
    const floor = y + object.floor * size;
    return opacity(.26, group(
      '<ellipse cx="0" cy="0" rx="230" ry="39" fill="none" stroke="' + rule + '" stroke-width="5"/>' +
      '<ellipse cx="0" cy="7" rx="164" ry="24" fill="' + rule + '"/>', x, floor, size,
    )) + group(object.shape, x, y, size);
  };
  const heading = (value: string) =>
    value ? label(value, 540, 204, 832, 67, text, true) : "";
  const tag = (value: string, x: number, y: number, width: number, index: number) =>
    rect(x - width / 2, y - 84, width, 168, 28, background, accents[index], 4) +
    rect(x - width / 2 + 25, y - 56, 8, 112, 4, accents[index]) +
    label(value, x + 11, y, width - 83, 54, text, true);
  return { plate, heading, subjectAt, tag, palette };
}

type Stage = ReturnType<typeof stage>;

function beatPose(action: StoryBeat["action"], viewpoint: StoryBeat["viewpoint"]): Pose {
  if (action === "return") return WIDE;
  const base = viewpoint === "detail" ? DETAIL : WIDE;
  if (action === "approach") return { ...base, x: 698 };
  if (action === "compare") return { ...base, y: 535, size: .96 };
  return base;
}

function compareStates(stage: Stage, beat: StoryBeat, t: number) {
  const { tag, palette: { rule } } = stage;
  return opacity(t, line("M540 1047v160", rule, 3)) +
    tag(beat.initialState, lerp(540, 284, t), 1125, lerp(796, 408, t), 0) +
    opacity(t, tag(beat.result, lerp(858, 796, t), 1125, 408, 1));
}

function beatStates(stage: Stage, beat: StoryBeat, t: number, before?: StoryBeat) {
  const { tag } = stage;
  const old = before?.action === "compare" && before.initialState !== before.result
    ? compareStates(stage, before, 1)
    : tag(beat.initialState, 540, 1125, 796, 0);
  if (!t) return old;
  if (beat.action === "compare" && beat.initialState !== beat.result) return compareStates(stage, beat, t);
  if (beat.initialState === beat.result && before?.action !== "compare") return old;
  const amount = beat.action === "replace" ? 102 : beat.action === "reveal" ? 47 : 72;
  return (t < 1 ? opacity(1 - t, group(old, 0, -amount * t)) : "") +
    opacity(t, tag(beat.result, 540, 1125 + amount * (1 - t), 796, 0));
}

function planFilm(
  lesson: Lesson, voices: Clock[], stage: Stage, plan: NonNullable<Lesson["storyPlan"]>, eligible: boolean[],
): (Draw | undefined)[] {
  let elapsed = 0;
  const sceneStarts = voices.map(voice => {
    const start = elapsed;
    elapsed += voice.frames;
    return start;
  });
  const spoken = voices.map(voice => timedTokens(cueWords(voice)));
  const scripts = lesson.scenes.map(({ narration }, i) => tokens(narration)
    .map((value, k, all) => ({ value, frame: Math.floor(k * voices[i].frames / all.length) })));
  const nextWord = voices.map(() => 0);
  const nextScriptWord = voices.map(() => 0);
  const begins = plan.beats.map(beat => {
    const { scene } = beat;
    const phrase = tokens(beat.spokenPhrase);
    const scriptIndex = phraseAt(scripts[scene], phrase, nextScriptWord[scene]);
    const wordIndex = phraseAt(spoken[scene], phrase, nextWord[scene]);
    if (wordIndex >= 0) nextWord[scene] = wordIndex + phrase.length;
    nextScriptWord[scene] = scriptIndex + phrase.length;
    const at = spoken[scene][wordIndex]?.frame ?? scripts[scene][scriptIndex]?.frame ?? 0;
    return sceneStarts[scene] + bounded(at, 0, voices[scene].frames - 1);
  });
  // Hold the opening question while the subject is investigated. Retire it
  // when the first authored answer is revealed.
  const reveal = begins[plan.beats.findIndex(beat => beat.action === "reveal")];
  const question = stage.heading(plan.openingQuestion);
  const draw = (frame: number) => {
    const index = begins.findLastIndex(start => start <= frame);
    const beat = plan.beats[Math.max(0, index)];
    const before = index > 0 ? plan.beats[index - 1] : undefined;
    const previous = before ? beatPose(before.action, before.viewpoint) : WIDE;
    const current = beatPose(beat.action, beat.viewpoint);
    const available = (begins[index + 1] ?? elapsed) - begins[index];
    const duration = Math.max(1, Math.min(19, Math.floor(available * .68)));
    const change = index < 0 ? 0 : ease((frame - begins[index] + 1) / duration);
    const position = blend(previous, current, change);
    const opening = 1 - ease((frame - reveal) / 14);
    return stage.plate + (opening ? opacity(opening, question) : "") + stage.subjectAt(position, beat.action === "compare" ? change : 0) +
      beatStates(stage, beat, change, before);
  };
  return sceneStarts.map((start, index) => eligible[index] ? frame => draw(start + frame) : undefined);
}

function genericScenes(lesson: Lesson, protectedScenes: boolean[]) {
  return lesson.scenes.map((scene, i) => {
    if (protectedScenes[i] || !/^(flow|core|compare)\|/.test(scene.visual)) return;
    // Precise and specialized illustrations lack generic focus areas.
    // Let the existing drawing path retain their original geometry.
    const { focus } = sceneArtwork(lesson, i);
    if (focus) return { scene, focus, kind: scene.visual.split("|")[0] };
  });
}

function fallbackFilm(voices: Clock[], stage: Stage, scenes: ReturnType<typeof genericScenes>): (Draw | undefined)[] {
  return scenes.map((info, index) => {
    if (!info) return;
    const { scene, focus, kind } = info;
    const voice = voices[index];
    const words = cueWords(voice);
    const matches = spokenBeats(focus, words);
    const questionEnd = words.find(word => word.text.includes("?"))?.end ??
      (scene.narration.includes("?")
        ? Math.round((scene.narration.indexOf("?") + 1) / scene.narration.length * voice.frames)
        : 0);
    const starts = [0];
    for (let step = 1; step < focus.length; step++) {
      const target = matches.find(beat => beat.layer === step)?.start ?? Math.round(voice.frames * step / (focus.length + 1));
      starts.push(Math.max(starts[step - 1] + 1, questionEnd, Math.min(voice.frames - 1, target)));
    }
    const final = index === scenes.length - 1;
    const repeated = index > 0 && scene.visual === scenes[index - 1]?.scene.visual && !scene.narration.includes("?");
    if (repeated) starts.fill(-14);
    const previous = scenes[index - 1];
    const from = previous ? pose(previous.kind, false, 1) : WIDE;
    return frame => {
      const phase = starts.slice(1).reduce((total, at) => total + ease((frame - at + 1) / 14), 0) / Math.max(1, starts.length - 1);
      const position = blend(from, pose(kind, final, phase), ease(frame / 19));
      return stage.plate + stage.heading(scene.heading) + stage.subjectAt(position, kind === "compare" ? phase : 0) +
        (kind === "compare"
          ? comparison(stage, focus.map(area => area.labels), ease((frame - starts[1] + 1) / 14))
          : evidence(stage, focus.map(area => area.labels[0]), starts, frame, kind));
    };
  });
}

function pose(kind: string, final: boolean, phase: number): Pose {
  if (final) return WIDE;
  if (kind === "flow") return { ...WIDE, x: 540 + 112 * phase };
  if (kind === "compare") return blend(WIDE, { x: 540, y: 505, size: .94 }, phase);
  return blend(WIDE, DETAIL, phase);
}

function comparison({ tag, palette }: Stage, rows: string[][], t: number) {
  const [a, b] = rows;
  const pair = (labels: string[], x: number, i: number) =>
    tag(labels[0], x, 1008, 405, i) + label(labels[1], x, 1176, 384, 49, palette.text, true);
  return pair(a, lerp(540, 286, t), 0) + (t ? opacity(t, pair(b, lerp(853, 794, t), 1)) : "");
}

function evidence({ tag, palette }: Stage, labels: string[], starts: number[], frame: number, kind: string) {
  if (kind === "flow") {
    const last = starts.findLastIndex(start => start <= frame);
    const t = last > 0 ? ease((frame - starts[last] + 1) / 13) : 1;
    const prior = t < 1 ? opacity(1 - t, tag(labels[last - 1], 540 - 116 * t, 1055, 748, (last - 1) % 3)) : "";
    const active = opacity(t, tag(labels[last], 540 + 116 * (1 - t), 1055, 748, last % 3));
    return prior + active + (last > 0 ? label(labels[0], 540, 1236, 748, 38, palette.text, true) : "");
  }
  const [main, ...details] = labels;
  const step = 840 / details.length;
  return tag(main, 540, 1008, 764, 0) + details.map((detail, i) => {
    const progress = ease((frame - starts[i + 1] + 1) / 14);
    return progress ? opacity(progress,
      label(detail, 120 + step * (i + .5), 1211 + 38 * (1 - progress), step - 20, 43, palette.text, true),
    ) : "";
  }).join("");
}

/** Draw inside the full portrait above the caption band. Unsupported scenes
 * fall through individually so precise existing diagrams stay available. */
export function storyFilm(lesson: Lesson, voices: Clock[], protectedScenes: boolean[] = []): (Draw | undefined)[] | undefined {
  if (lesson.template !== "story" || !lesson.scenes.length || lesson.scenes.length !== voices.length ||
    voices.some(voice => voice.frames < 1)) return;
  // A complete teaching prediction belongs to the original setup, question
  // and reveal. Keep that sequence intact even if only one scene is a choice.
  if (lesson.scenes.some(scene => scene.visual.startsWith("choice|"))) return;
  const river = riverFilm(lesson, voices);
  if (river) return river;
  const phone = phoneStory(lesson, voices);
  if (phone) return phone;
  const plan = validateStoryPlan(lesson.storyPlan, lesson.scenes);
  if (lesson.storyPlan && !plan) return;
  const scenes = genericScenes(lesson, protectedScenes);
  if (scenes.every(scene => !scene)) return;
  const opening = lesson.scenes[0];
  const subject = plan?.subjectId ?? (opening.visual.split("|")[1] ?? "") + " " + opening.narration;
  const storyboard = stage(subject, lessonPalette(lesson.theme));
  if (plan) return planFilm(lesson, voices, storyboard, plan, scenes.map(Boolean));
  return fallbackFilm(voices, storyboard, scenes);
}
