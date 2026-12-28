import { riverStory } from "./river-story";
import { questionKey, type Lesson, type LessonScene } from "./types";

// A complete, local story that doubles as the template's playable example.
// Keep standard diagrams as a fallback when a user edits individual scenes.
const short = [
  ["The message", "Your work is sloppy. Maya reads the message and types a furious reply.", "core|Maya|Critical message|Angry draft"],
  ["Before she hits send", "Her face feels hot. Has she already failed at Stoicism?", "core|First reaction|Hurt|Anger"],
  ["The thought", "That first sting came on its own. Then came a thought. He thinks I'm useless.", "compare|Message|Sloppy work|Interpretation|I'm useless"],
  ["Read it again", "Wait. Did he actually say that? She reads it again and deletes her draft.", "core|Pause|Check the words|Delete the draft"],
  ["A different reply", "Still hurt, she asks, which part needs work? That's one Stoic practice. Question your judgment before you act.", "core|Stoic practice|Check the judgment|Choose a reply"],
];

const long = [
  [short[0][0], "Your work is sloppy. Maya reads the message from her coworker and starts typing a reply. Maybe you should do it yourself.", short[0][2]],
  [short[1][0], "Her thumb hovers over send. Her face feels hot. If Stoicism means staying calm, has she already failed before she even replies?", short[1][2]],
  [short[2][0], "That first sting came on its own. Then came a thought. He thinks I'm useless. Suddenly the message feels much more personal.", short[2][2]],
  ["The distinction", "The Stoics distinguished an initial impression from accepting it as true. Maya can pause and ask what she actually knows about his judgment.", "compare|First impression|Automatic|Accepting it|Open to question"],
  [short[3][0], "She reads it again. He criticized her work. Did he say she was useless? No. She deletes the angry draft.", short[3][2]],
  [short[4][0], "Still hurt, she asks, which part needs work? She can't control his answer. But she can question her judgment and choose a fair response.", short[4][2]],
];

export function storySample(prompt: string, duration: 30 | 60): Lesson | undefined {
  const river = riverStory(prompt, duration);
  if (river) return river;
  if (questionKey(prompt) !== "stoicism in one text message" && !/^(?:what is |what's |explain |teach me about )?stoicism$/.test(questionKey(prompt))) return;
  const scenes = (duration === 30 ? short : long).map(([heading, narration, visual]) => ({ heading, narration, visual }));
  return { title: "Stoicism in one text message", template: "story", theme: "parchment", mode: "sample", scenes, sources: [] };
}

export function phoneSequence(scenes: LessonScene[]) {
  const script = scenes.length === short.length ? short : long;
  return scenes.length === script.length && scenes.every((scene, i) =>
    scene.narration === script[i][1] && scene.visual === script[i][2] && scene.heading === script[i][0]);
}
