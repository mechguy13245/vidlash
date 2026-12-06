/**
 * Deterministic outputs for every agent, used when no Claude credentials are
 * configured. They are shaped like real outputs and pass the lint checks, so
 * the full pipeline, API and canvas can be exercised offline.
 */
import type { Budget } from "../playbook";
import type { Angles, FactSheet, HookCandidate, ScriptDraft, Storyboard } from "../schemas";
import type { PipelineInput } from "./context";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function mockResearch(topic: string) {
  return {
    notes: `Mock research notes for "${topic}". Configure ANTHROPIC_API_KEY to research with web search.`,
    urls: ["https://en.wikipedia.org/wiki/Special:Search?search=" + encodeURIComponent(topic)],
  };
}

export function mockFactSheet(input: PipelineInput, url: string): FactSheet {
  const t = input.topic;
  return {
    topic_summary: `${cap(t)} solves one annoying problem. Everything else is detail.`,
    claims: [
      { claim_id: "c1", claim: `${cap(t)} exists to solve one core problem.`, source_url: url, quote: "(mock)", numbers: [], confidence: "medium" },
      { claim_id: "c2", claim: `Most people describe ${t} wrong.`, source_url: url, quote: "(mock)", numbers: [], confidence: "low" },
      { claim_id: "c3", claim: `${cap(t)} works by a simple check step.`, source_url: url, quote: "(mock)", numbers: [], confidence: "medium" },
    ],
    misconceptions: [`${cap(t)} is only for experts.`],
  };
}

export function mockAngles(input: PipelineInput): Angles {
  return {
    angles: [
      { angle_id: "a1", angle: `What ${input.topic} actually does, through a restaurant kitchen`, core_question: `Why does ${input.topic} need a checking step?`, metaphor: "a busy restaurant kitchen", claim_ids: ["c1", "c3"], est_probability: 0.5 },
      { angle_id: "a2", angle: `The mistake everyone makes about ${input.topic}`, core_question: `What do people get wrong about ${input.topic}?`, metaphor: "a bouncer at a club", claim_ids: ["c2"], est_probability: 0.15 },
    ],
    chosen_angle_id: "a1",
  };
}

export function mockHooks(input: PipelineInput): HookCandidate[] {
  const t = input.topic;
  const lines: [HookCandidate["formula"], string][] = [
    ["myth_bust", `Everyone explains ${t} wrong.`],
    ["curiosity_question", `Why does ${t} even exist?`],
    ["doing_it_wrong", `You've been picturing ${t} wrong.`],
    ["contrast", `${cap(t)}: simpler than you think.`],
    ["stakes", `Skip this and ${t} will bite you.`],
    ["pov", `POV: you finally get ${t}.`],
  ];
  return lines.map(([formula, spoken], i) => ({
    hook_id: `h${i + 1}`,
    formula,
    spoken,
    on_screen_text: cap(t).split(" ").slice(0, 4).join(" "),
    first_frame: "Close-up of the character, raised eyebrow, the topic slams in as text",
    payoff_claim_ids: ["c1"],
    est_probability: 0.3 - i * 0.04,
  }));
}

const BODY: Record<string, (t: string) => [string, string, string]> = {
  setup: (t) => [`Here's the weird part. ${cap(t)} isn't hard, it's just explained badly, and it hides one simple trick. So what is it?`, "simple trick", "So what is the trick?"],
  intuition: (t) => [`Picture a busy restaurant. Orders fly in, someone checks every ticket, and the kitchen only cooks the ones that pass. That checker is the heart of ${t}, and it does one job.`, "checker", "But why check at all?"],
  mechanism: () => [`Step by step: something asks, something checks, and something answers. Skip the check and the kitchen cooks anything, for anyone. That loop is the whole system.`, "check", "So what happens when it works?"],
  example: () => [`Say a fake order sneaks in. The checker reads it, it doesn't match, and it goes in the bin. Nothing gets cooked. Nobody gets food poisoning.`, "fake order", "And the real payoff?"],
  payoff: (t) => [`So that's ${t}: a checker in the middle that decides what gets through. Everything else is just extra seasoning on that one simple idea, and now you can see it everywhere.`, "checker", ""],
};

export function mockScript(input: PipelineInput, hook: HookCandidate, budgets: Budget[]): ScriptDraft {
  const t = input.topic;
  return {
    title: `${cap(t)} in ${input.duration} seconds`,
    scenes: budgets.map((b) => {
      if (b.beat === "hook") {
        return { scene_id: b.scene_id, kind: b.kind, beat: b.beat, dialogue: hook.spoken, exit_hook: "So what's really going on?", claim_ids: ["c2"], caption_emphasis: [hook.spoken.split(/\s+/)[1]?.replace(/[^\w']/g, "") || "wrong"], on_screen_text: hook.on_screen_text, visual_idea: hook.first_frame };
      }
      if (b.beat === "outro") {
        return { scene_id: b.scene_id, kind: b.kind, beat: b.beat, dialogue: `Next time someone says ${t}, just nod. You actually get it now.`, exit_hook: "", claim_ids: [], caption_emphasis: ["get it"], on_screen_text: "Now you get it", visual_idea: "Character winks at camera" };
      }
      const [dialogue, emphasis, exit] = (BODY[b.beat] ?? BODY.mechanism)(t);
      const trimmed = dialogue.split(/\s+/).slice(0, Math.round(b.words * 1.1)).join(" ");
      return { scene_id: b.scene_id, kind: b.kind, beat: b.beat, dialogue: trimmed, exit_hook: exit || (b.beat === "payoff" ? "" : "What next?"), claim_ids: ["c1", "c3"], caption_emphasis: trimmed.includes(emphasis) ? [emphasis] : [trimmed.split(/\s+/)[2]?.replace(/[^\w']/g, "") ?? "it"], on_screen_text: cap(b.beat), visual_idea: "Cartoon restaurant kitchen with order tickets flying in" };
    }),
    loop_line: "",
  };
}

export function mockStoryboard(script: ScriptDraft): Storyboard {
  return {
    scenes: script.scenes.map((s, i) => ({
      scene_id: s.scene_id,
      shot_type: s.kind === "body_voiceover" ? (i % 2 ? "insert" : "diagram") : "close_up",
      camera_move: s.kind === "body_voiceover" ? "push_in" : "static",
      subject: s.visual_idea,
      action: s.kind === "body_voiceover" ? "elements animate in on the cue word" : "the character speaks straight to camera",
      setting: "clean, uncluttered background in the brand palette",
      show_character: s.kind !== "body_voiceover",
      emotion: i === 0 ? "smug" : s.kind === "outro_talking" ? "warm" : "curious",
      cue_word: s.caption_emphasis[0] ?? "",
      energy: i % 2 ? "mid" : "high",
      voice_tag: "",
      pause_after_ms: s.kind === "outro_talking" ? 0 : 200,
    })),
  };
}
