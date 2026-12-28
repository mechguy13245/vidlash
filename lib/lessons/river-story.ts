import { questionKey, type Lesson } from "./types";

const beats = [
  ["A dark cabin", "Can this river turn on that light? Drop a wheel in the shallows. It barely moves. The cabin stays dark.", "flow|Shallow water|Slow wheel|Dark cabin"],
  ["Save the drop", "Look upstream. The river is higher there. A dam holds a pool above the wheel. Now open a pipe near the bottom.", "flow|Higher pool|Open pipe|Water flows downhill"],
  ["Follow the water", "Water rushes down the pipe and spins the wheel. That wheel is a turbine. But look at the window. Still dark.", "flow|Fast water|Spinning turbine|No electricity yet"],
  ["Inside the generator", "Follow the shaft inside. It spins a magnet past coils of wire. The changing magnetic field creates a voltage across the coils.", "flow|Turning shaft|Spinning magnet|Changing field|Voltage"],
  ["Close the circuit", "Connect the generator to the lamp. Now current flows and the cabin lights up. So what happens if we shut the gate?", "flow|Connect wires|Current flows|Lamp lights"],
  ["Try it again", "The turbine slows. The light goes out. Open it again, and there it is. The river keeps flowing downstream. Its drop powered the light.", "flow|Gate reopens|Turbine turns|Cabin lights up"],
];
const brief = [
  [beats[0][0], "Can this river light that cabin? A wheel in the shallows barely turns.", beats[0][2]],
  [beats[1][0], "Upstream, a dam holds water higher. Open a pipe and water races downhill.", beats[1][2]],
  [beats[2][0], "The water spins a turbine. But the cabin is still dark.", beats[2][2]],
  [beats[3][0], "The turbine turns a magnet past wire coils, creating a voltage.", beats[3][2]],
  [beats[4][0], "Connect the lamp. Current flows, and the window glows. The falling water powered the light.", beats[4][2]],
];

export function riverStory(prompt: string, duration: 30 | 60): Lesson | undefined {
  if (!/^(?:can this river turn on that light|how (?:do|does) (?:a |an )?(?:hydroelectric dams?|hydropower|hydroelectricity) work|how (?:do|does) (?:a |an )?(?:hydroelectric )?dams? (?:make|generate|produce) electricity|hydropower|hydroelectricity)$/.test(questionKey(prompt))) return;
  return {
    title: "Can this river turn on that light?", mode: "sample", template: "story", theme: "navy", sources: [],
    scenes: (duration === 30 ? brief : beats).map(([heading, narration, visual]) => ({heading, narration, visual})),
  };
}

export function riverSequence(lesson: Lesson) {
  const script = lesson.scenes.length === brief.length ? brief : beats;
  return lesson.template === "story" && lesson.scenes.length === script.length &&
    lesson.scenes.every((s, i) => s.narration === script[i][1] && s.visual === script[i][2] && s.heading === script[i][0]);
}
