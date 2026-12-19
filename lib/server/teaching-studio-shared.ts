import "server-only";
import sharp from "sharp";
import { SCHEMA_VERSION, type ScriptDraft, type ScriptScene, type HookCandidate } from "@/lib/ai/schemas";
import { mockStoryboard } from "@/lib/ai/agents/mock";
import { imageKey, voiceKey, type SceneAsset } from "@/lib/canvas/assets";
import type { ScriptRunOutput, AssetsRunInput, AssetsRunOutput } from "@/lib/inngest/functions";
import { sceneArt } from "@/lib/lessons/art";
import type { Lesson } from "@/lib/lessons/types";
import { estimateWords } from "@/lib/media/tts";

// Shared teaching transforms use only bounded in-memory images and text.
// Hosted Studio must not import the offline queue or native video renderer.
export function toScript(lesson: Lesson): ScriptDraft {
  const scenes = lesson.scenes.map(({ heading, narration }, i): ScriptScene => {
    const last = i === lesson.scenes.length - 1;
    return {
      scene_id: "s" + (i + 1),
      kind: i === 0 ? "hook_talking" : last ? "outro_talking" : "body_voiceover",
      beat: i === 0 ? "hook" : last ? "outro" : i === 1 ? "setup" : i === 2 ? "mechanism" : "example",
      dialogue: narration,
      exit_hook: "",
      claim_ids: [],
      caption_emphasis: [narration.match(/[a-zA-Z]{5,}/)?.[0] || narration.split(" ")[0]].map((word) =>
        word.slice(0, 40),
      ),
      on_screen_text: heading,
      visual_idea: heading,
    };
  });
  return { title: lesson.title, scenes, loop_line: "" };
}

export function scriptResult(lesson: Lesson) {
  const script = toScript(lesson);
  const storyboard = mockStoryboard(script);
  for (const [i, row] of storyboard.scenes.entries()) {
    row.setting = lesson.scenes[i].visual;
    row.show_character = false;
    row.shot_type = "diagram";
    row.action = "Reveal the diagram in steps";
  }
  const hook: HookCandidate = {
    hook_id: "h1",
    formula: "curiosity_question",
    spoken: script.scenes[0].dialogue,
    on_screen_text: script.scenes[0].on_screen_text,
    first_frame: script.scenes[0].visual_idea,
    payoff_claim_ids: [],
    est_probability: 1,
  };
  const output: ScriptRunOutput = {
    schemaVersion: SCHEMA_VERSION,
    demo: lesson.mode === "sample",
    title: script.title,
    scenes: script.scenes.map((s, i) => ({
      ...s,
      storyboard: storyboard.scenes[i],
      renderPrompt: s.visual_idea,
    })),
    hook,
    hooks: [],
    lintIssues: [],
    factCheck: { verdicts: 0, fixedScenes: [] },
    facts: { claims: 0, sources: lesson.sources },
  };
  return { script, storyboard, output };
}

export function assemble(input: AssetsRunInput, title: string): Lesson {
  return {
    title,
    mode: "notes",
    sources: [],
    scenes: input.scenes.map((s) => ({
      heading: (s.visual || s.dialogue).slice(0, 60),
      narration: s.dialogue,
      visual: s.storyboard?.setting ?? "",
    })),
  };
}

export async function preview(input: AssetsRunInput, title: string): Promise<AssetsRunOutput> {
  const lesson = assemble(input, title);
  const scenes: SceneAsset[] = [];
  for (const [i, s] of input.scenes.entries()) {
    const old = input.reuse[s.sceneId];
    const words = !s.makeVoice && old ? old.words : estimateWords(s.dialogue, input.voice.speed);
    const image =
      !s.makeImage && old
        ? old.image
        : "data:image/jpeg;base64," +
          (
            await sharp(await sceneArt(lesson, i))
              .resize(450)
              .jpeg({ quality: 85 })
              .toBuffer()
          ).toString("base64");
    scenes.push({
      sceneId: s.sceneId,
      image,
      audioUrl: null,
      words,
      seconds: (words.at(-1)?.end ?? 0) + 0.3,
      pauseAfterMs: s.storyboard?.pause_after_ms ?? 150,
      showCharacter: false,
      voiceKey:
        !s.makeVoice && old ? old.voiceKey : voiceKey(s.dialogue, input.voice, s.storyboard?.voice_tag),
      imageKey: !s.makeImage && old ? old.imageKey : imageKey(s.visual, s.storyboard, input.character),
    });
  }
  return { scenes };
}

