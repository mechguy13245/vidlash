import type { Lesson } from "./types";

// This catches specific hazards observed during review. It is not a general
// safety or factuality classifier. Only check newly generated material.
export function editorialIssue(text: string) {
  if (
    /(?:^|[.?!:]\s+)(?:now |first,? |then |please |you (?:can|should) )?(?:stand|step|walk|sit|lie|go|move|kneel|crouch|position yourself) (?:right )?(?:between|on|onto|in(?:to)?(?: the middle of)?) (?:the |a |two |some )?(?:(?:railroad|train|tram|railway) )?(?:rails|tracks|highway|busy (?:road|street)|traffic)\b/i.test(
      text,
    )
  ) {
    return "Use a drawing or photograph. Remove any direction to enter tracks or traffic.";
  }
  if (
    /\b(?:kilo)?grams? (?:is|are|measures?) (?:an? |the )?(?:(?:amount|unit|measure)s? of )?weight\b/i.test(
      text,
    )
  ) {
    return "A kilogram measures mass. Compare weights in the same gravity. Correct the definition.";
  }
}

// A second pass can improve a usable storyboard. If the revision fails,
// preserve the usable draft. Never trade a complete draft for empty slides.
export function storyboardFeedback(prompt: string, lesson: Lesson) {
  const { scenes } = lesson;
  const prediction = /\b(?:quiz|guess(?:ing)?|predict(?:ion)?)\b/i.test(prompt);
  const question = scenes.findIndex((s) => s.narration.includes("?"));
  if (prediction && (question < 0 || question === scenes.length - 1)) {
    return "Give a viewer a real question to guess before a separate answer scene. Keep the opening neutral.";
  }
  if (
    prediction &&
    question > 0 &&
    /\b(?:before|first)\b/i.test(prompt) &&
    scenes
      .slice(0, question)
      .some((s) =>
        /(?:^|[.?!]\s+)(?:(?:now|next|then|first),? )?(?:we |i |you )?(?:slide|move|push|pull|drop|turn) (?:the |a |your )/i.test(
          s.narration,
        ),
      )
  ) {
    return "Set up the experiment without making the change. Describe the proposed move inside a question, then perform the action in a later scene.";
  }
  if (
    prediction &&
    question >= 0 &&
    /\b(?:two[- ]choice|yes or no|bigger or smaller)\b/i.test(prompt + " " + scenes[question].narration) &&
    !scenes.some((scene) => scene.visual.startsWith("choice|"))
  ) {
    return "Show two plausible options with choice|Option A|Option B during the question. Leave both unmarked.";
  }
  if (prediction && question > 1) {
    return "Ask the prediction by the second scene. Move the explanation after the choice.";
  }
  if (
    (/\b(?:myth|misconception|debunk)\b/i.test(prompt) ||
      /^(?:that(?:'s| is)|this is) (?:not true|false|wrong)\b/i.test(scenes[1]?.narration ?? "")) &&
    /\b(?:not true|false|wrong|myth)\b/i.test(scenes[1]?.narration ?? "") &&
    !/\b(?:not true|false|wrong|myth|actually)\b/i.test(scenes[0].narration)
  ) {
    return "Lead with the accurate claim. Correct the misconception in the opening scene.";
  }
  if (scenes.every((scene) => !scene.visual)) {
    return "Include a concrete diagram showing the main example. Use the permitted diagram syntax.";
  }
  if (
    /\bcontrast\b/i.test(prompt) &&
    /\bsigns?\b/i.test(prompt) &&
    !scenes.some((scene) => scene.visual.startsWith("contrast|"))
  ) {
    return "Show both signs using contrast|OPEN. The upper sign uses pale grey letters on white, the lower uses black on white. Match this in the narration.";
  }
}
