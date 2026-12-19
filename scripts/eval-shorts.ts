/**
 * Offline by default. Compare evidence across runs instead of treating a
 * structural count as a measure of what viewers learned or watched.
 */
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { artSteps } from "../lib/lessons/art";
import { canGenerate, writeLesson } from "../lib/lessons/author";
import { editorialIssue, storyboardFeedback } from "../lib/lessons/editor";
import { captionPages } from "../lib/lessons/captions";
import { motionShot, timedSteps } from "../lib/lessons/motion";
import { CAPTION_STYLES, normalizeCaptionStyle } from "../lib/lessons/caption-styles";
import { revealFrames } from "../lib/lessons/media-frames";
import { FPS, recordVoices } from "../lib/lessons/media-speech";
import { renderLesson } from "../lib/lessons/render";
import { lessonIssues } from "../lib/lessons/messages";
import { catalog, referenceLesson } from "../lib/lessons/references";
import { sampleLesson } from "../lib/lessons/samples";
import { EXAMPLES, type Lesson } from "../lib/lessons/types";
import { beginTrace, closeTraces } from "../lib/server/traces";
import { shortsCases } from "./shorts-cases";

const { values } = parseArgs({
  options: {
    trace: { type: "boolean" },
    render: { type: "boolean" },
    captions: { type: "string" },
    speech: { type: "boolean" },
    generate: { type: "boolean" },
    drafts: { type: "string" },
    out: { type: "string" },
    only: { type: "string" },
    pack: { type: "string" },
  },
});
type Draft = {
  id: string;
  prompt: string;
  duration: 30 | 60;
  lesson?: Lesson;
  error?: string;
};
if (values.captions && values.captions !== "rotate" && !CAPTION_STYLES.some((s) => s === values.captions)) {
  throw Error("Use --captions pop, marker, classic or rotate");
}
const styleFor = (index: number) =>
  values.captions === "rotate"
    ? CAPTION_STYLES[index % CAPTION_STYLES.length]
    : normalizeCaptionStyle(values.captions);
const selected = values.only?.split(",");
const suite = shortsCases.filter(([id]) => !selected || selected.includes(id));
const failures: string[] = [];

async function drafts(out: string) {
  if (!suite.length || selected?.some((id) => !suite.some(([key]) => key === id))) {
    throw Error("Unknown --only case. Choose from " + shortsCases.map(([id]) => id).join(", "));
  }
  if (values.generate && !canGenerate()) throw Error("No local writer is configured.");
  const items: Draft[] = [];
  for (const [id, duration, prompt] of suite) {
    if (values.drafts) {
      const item = JSON.parse(await readFile(path.join(values.drafts, id + ".json"), "utf8"));
      if (item.id !== id || item.prompt !== prompt || item.duration !== duration)
        throw Error("Prompt mismatch for " + id);
      items.push(item);
    } else {
      const item: Draft = { id, prompt, duration };
      try {
        item.lesson = await writeLesson({ id: randomUUID(), prompt, duration });
      } catch (error) {
        item.error = error instanceof Error ? error.message : "Unknown writer error";
      }
      await writeFile(path.join(out, id + ".json"), JSON.stringify(item), { mode: 0o600, flag: "wx" });
      items.push(item);
    }
  }
  return items;
}

function prepared() {
  const items: Draft[] = [];
  for (const duration of [30, 60] as const) {
    EXAMPLES.forEach((prompt, i) =>
      items.push({
        id: "sample-" + i + "-" + duration,
        prompt,
        duration,
        lesson: sampleLesson(i, duration),
      }),
    );
    catalog
      .flatMap((g) => g.questions)
      .forEach((prompt, i) =>
        items.push({
          id: "reference-" + i + "-" + duration,
          prompt,
          duration,
          lesson: referenceLesson(prompt, duration),
        }),
      );
  }
  return items;
}

async function assess({ id, prompt, duration, lesson, error }: Draft, temp: string, captionStyle: ReturnType<typeof styleFor>) {
  const expectation = suite.find(([key]) => key === id)?.[3];
  const clarify = id === "missing" || id === "conflict";
  const declined = id === "missing"
    ? error === lessonIssues.clarify || error === lessonIssues.material
    : error === lessonIssues.conflict;
  if (clarify ? !!lesson || !declined : !lesson) failures.push(id + " unexpected answer or refusal");
  if (!lesson) return { id, prompt, expectation, error, clarify };
  const { scenes } = lesson;
  const voices = values.speech || values.render ? await recordVoices(lesson, temp, duration) : undefined;
  const transcript = scenes
    .map((scene) => scene.narration.trim())
    .join(" ")
    .replace(/\s+/g, " ");
  const seconds = voices && voices.reduce((sum, v) => sum + v.frames, 0) / FPS;
  const cues = voices?.flatMap((v) =>
    v.cues.map((cue) => ({
      text: cue.text,
      seconds: (cue.end - cue.start) / FPS,
    })),
  );
  if (cues && cues.map((cue) => cue.text).join(" ") !== transcript) failures.push(id + " caption mismatch");
  const pages = voices?.flatMap((voice) =>
    captionPages(voice, captionStyle).map((page) => ({
      text: page.tokens.map((token) => token.text).join(" "),
      seconds: (page.end - page.start) / FPS,
    })),
  );
  if (pages && pages.map((page) => page.text).join(" ") !== transcript)
    failures.push(id + " on-screen caption mismatch");
  const speech =
    seconds && cues && pages
      ? {
          seconds,
          cues: cues.length,
          pages: pages.length,
          fastPages: pages.filter((p) => p.seconds < 0.8 || p.text.length > 22 * p.seconds + 1e-6),
          fast: cues.filter((c) => c.seconds < 0.8 || c.text.length > 22 * c.seconds + 1e-6),
        }
      : undefined;
  const steps = scenes.map((_, i) => artSteps(lesson, i));
  // Structural-only runs never fabricate timestamps. Speech timing comes
  // from the same prepared or synthesized samples the renderer consumes.
  const shots = voices?.map((voice, i) => motionShot(lesson, i, voice.cues, voice.frames));
  const firstChanges = voices?.map((voice, i) => {
    const shot = shots?.[i];
    if (shot) {
      const first = shot.draw(0);
      for (let frame = 1; frame < voice.frames; frame++) if (first !== shot.draw(frame)) return frame / FPS;
      return null;
    }
    const at = timedSteps(
      scenes[i].visual,
      voice.cues,
      revealFrames(voice.frames, steps[i], i === 0),
      voice.frames,
    )[1];
    return at === undefined ? null : at / FPS;
  });
  const warnings: string[] = [];
  const issue = editorialIssue(transcript);
  if (issue) failures.push(id + " " + issue);
  const feedback = expectation && storyboardFeedback(prompt, lesson);
  if (feedback) warnings.push(feedback);
  if (seconds && Math.abs(seconds - duration) > duration * 0.1) warnings.push("Duration outside 10%");
  if (speech?.fast.length) warnings.push("Check WebVTT cue speed");
  if (speech?.fastPages.length) warnings.push("Check on-screen caption speed");
  if (firstChanges?.some((v) => v !== null && v > 3)) warnings.push("Slow reveal");
  if (scenes.some((s) => /^Part \d+ of \d+$/i.test(s.heading))) warnings.push("Placeholder heading");
  if (scenes.some((s) => !s.visual)) warnings.push("Check fallback illustration");
  if (/^(?:welcome|in this video|let.s dive|today we.ll|here.s a fun fact)\b/i.test(transcript))
    warnings.push("Generic opening");
  if (scenes.some((s) => s.heading.toLowerCase() === prompt.toLowerCase())) warnings.push("Prompt echoed");
  if (!scenes.length || !transcript || steps.some((n) => n < 1)) failures.push(id + " incomplete");
  return {
    id,
    prompt,
    expectation,
    title: lesson.title,
    words: transcript.split(" ").length,
    scenes: scenes.length,
    planned: scenes.filter((s) => s.visual).length,
    steps,
    firstChanges,
    motion: shots?.map((shot) => shot?.kind ?? "layers"),
    captionStyle: voices ? captionStyle : undefined,
    speech,
    warnings,
    opening: scenes[0]?.narration,
    payoff: scenes.at(-1)?.narration,
  };
}

async function main() {
  if (!values.trace) process.env.VIDLASH_TRACE_EXPORT = "";
  if (values.generate && values.drafts) throw Error("Select either --generate or --drafts");
  if (values.only && !values.generate && !values.drafts)
    throw Error("Use --only with --generate or --drafts");
  Object.assign(process.env, {
    VIDLASH_OFFLINE: "1",
    VIDLASH_MEDIA_LIVE: "0",
    VIDLASH_LESSON_VOICE: "",
    VIDLASH_NARRATION_DIR: values.pack ?? "",
  });
  const out = path.resolve(values.out ?? ".vidlash/evals/" + Date.now());
  await mkdir(out, { recursive: true, mode: 0o700 });
  const items = values.generate || values.drafts ? await drafts(out) : prepared();
  const temp = await mkdtemp(path.join(tmpdir(), "vidlash-eval-"));
  const results = [];
  try {
    for (const [index, item] of items.entries()) {
      const captionStyle = styleFor(index);
      const trace = await beginTrace("shorts.evaluate", { seconds: item.duration, caseId: item.id });
      if (values.trace && !trace) throw Error("No Mastra trace. Use the eval:traced command.");
      const before = failures.length;
      trace?.phase("evaluate");
      try {
        const result = await assess(item, temp, captionStyle);
        results.push(result);
        if (values.render && item.lesson) {
          const dir = path.join(out, item.id);
          await mkdir(dir, { mode: 0o700 });
          const { seconds } = await renderLesson(
            item.lesson,
            dir,
            async () => {},
            item.duration,
            undefined,
            captionStyle,
          );
          await writeFile(
            path.join(dir, "transcript.txt"),
            item.lesson.scenes.map((s) => s.narration).join("\n\n"),
          );
          console.log(item.id, seconds + "s");
        }
        if (trace) {
          trace.finish("completed", {
            scenes: result.scenes,
            flags: result.warnings?.length,
            seconds: result.speech?.seconds,
          });
          console.log(item.id, "trace", trace.id);
          await trace.score("expected-response", failures.length === before ? 1 : 0);
          if (result.scenes) await trace.score("diagram-coverage", (result.planned ?? 0) / result.scenes);
          if (result.speech?.pages)
            await trace.score(
              "caption-readability",
              1 - result.speech.fastPages.length / result.speech.pages,
            );
        }
      } finally {
        trace?.finish("failed");
      }
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
    await closeTraces();
  }
  const videos = results.filter((r) => r.scenes);
  const summary = {
    cases: results.length,
    lessons: videos.length,
    plannedLessons: videos.filter((r) => r.planned).length,
    scenes: videos.reduce((sum, r) => sum + (r.scenes ?? 0), 0),
    plannedScenes: videos.reduce((sum, r) => sum + (r.planned ?? 0), 0),
    flagged: videos.filter((r) => r.warnings?.length).length,
    ...(values.speech || values.render
      ? {
          captionStyles: Object.fromEntries(CAPTION_STYLES.map(style => [style, videos.filter(r => r.captionStyle === style).length])),
          cues: videos.reduce((sum, r) => sum + (r.speech?.cues ?? 0), 0),
          pages: videos.reduce((sum, r) => sum + (r.speech?.pages ?? 0), 0),
          fastPages: videos.reduce((sum, r) => sum + (r.speech?.fastPages.length ?? 0), 0),
          fastCues: videos.reduce((sum, r) => sum + (r.speech?.fast.length ?? 0), 0),
          slowReveals: videos.flatMap((r) => r.firstChanges ?? []).filter((n) => n !== null && n > 3).length,
        }
      : {}),
  };
  const report = path.join(out, "report.json");
  await writeFile(report, JSON.stringify({ summary, failures, results }, null, 2), {
    mode: 0o600,
    flag: "wx",
  });
  console.log({ summary, failures, report });
  if (failures.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
