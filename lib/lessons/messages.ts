// Only known product messages may be displayed. A proxy, worker or provider
// can return an error field containing diagnostics intended for a developer.
export const lessonIssues = {
  unavailable: "Custom questions are unavailable. Pick an example or paste a script.",
  writing: "Couldn't write the script. Try a shorter question or paste a script.",
  plainText: "Use plain text with spaces. Remove long links or speech commands.",
  paragraphs: "Use up to 20 short paragraphs, each with words to read aloud.",
  conflict: "The counts conflict. Choose one number for each part.",
  scene: "Pick a scene listed under Scenes and captions.",
  drawing: "I can’t draw that change. Try a different picture or edit the script.",
  sameDrawing: "That drawing is already in the scene. Choose a different change.",
  inconsistent: "The numbers or explanation didn’t check out. Try a simpler question or paste a script.",
  review: "Couldn’t write an answer that passed review. Try rephrasing the question or paste a script.",
  shortest: "This is the shortest length. Edit the script to trim it further.",
  sameLength: "This video is already at that length. Edit the script to adjust it.",
  topic: "Add a subject, like “Why does bread rise?”",
  instructions: "Edit the script or ask for a shorter or longer version.",
  material: "VidLash can’t see attachments, images or voice notes. Paste the words or describe what you saw or heard in your question.",
  clarify: "Please give a specific topic and the details you want covered.",
  rewrite: "Couldn't make that change. Edit the script or rephrase your request.",
  interrupted: "Video creation stopped. Try again.",
  narration: "Couldn’t record the narration. Try again or edit the script.",
  render: "Couldn't finish the video. Try again or edit the script.",
  limit: "You have three videos in progress. Wait for one to finish.",
  hourly: "You’ve reached the hourly limit. Try again later.",
  capacity: "Video creation is temporarily paused. No credits were used. Please try again later.",
  busy: "Too many videos are in progress. Try again in a few minutes.",
  inUse: "Another version is using this audio. Wait for it to finish or cancel it before deleting the original.",
  original: "Wait for the original video to finish before editing.",
  newVersion: "This request belongs to another version. Start a new video.",
} as const;

// Progress comes from the worker and may outlive a deployment.
export function progressLabel(stage: string | null) {
  if (stage && /^Animating scene [0-9]{1,2} of [0-9]{1,2}$/.test(stage)) return stage;
  switch (stage) {
    case "Waiting to start": case "queued": case "Queued for rendering": return "Queued";
    case "Writing the lesson": case "Writing your lesson": case "finding angles":
    case "writing hooks": case "judging hooks": case "writing script": return "Writing script";
    case "Checking a related lesson": case "Refining the narration": case "Preparing illustrations": return stage;
    case "Using related reading to plan scenes": case "Writing narration and planning diagrams": return "Planning scenes";
    case "checking script": return "Checking script";
    case "fact-checking": case "researching": return "Checking facts";
    case "storyboarding": case "painting the scenes": case "Preparing scenes":
    case "Preparing diagrams and voice timing": return "Preparing scenes";
    case "Recording narration": case "recording the voice": case "reusing the voice": return "Preparing narration";
    case "Updating captions": return "Updating captions";
    case "editing your video": return "Making video";
    case "Checking playback": return "Checking playback";
    case "uploading": return "Saving video";
    default: return "In progress";
  }
}

const known = new Set<string>(Object.values(lessonIssues));

export function lessonMessage(value: unknown, fallback: string) {
  return typeof value === "string" && known.has(value) ? value : fallback;
}

export function lengthIssue(value: string, max: number, field: string) {
  const excess = value.length - max;
  if (excess <= 0) return "";
  return `Remove ${excess.toLocaleString("en-US")} character${excess === 1 ? "" : "s"} from the ${field}.`;
}

export function topicIssue(value: string) {
  if (value && value.trim().length < 2) return "Enter at least 2 characters.";
  return lengthIssue(value, 1000, "topic");
}

export function titleIssue(value: string, optional = false) {
  const length = value.trim().length;
  if (length === 0 && optional) return "";
  if (length < 2) return optional ? "Use 2 or more characters for the title or leave it blank." : "Use 2 or more characters for the title.";
  return lengthIssue(value, 100, "title");
}
