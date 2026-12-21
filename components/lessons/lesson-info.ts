import { normalizeCaptionStyle, type CaptionStyle } from "@/lib/lessons/caption-styles";
import type { LessonJob } from "@/lib/lessons/types";

export function captionName(style?: CaptionStyle) {
  const name = normalizeCaptionStyle(style);
  return name.charAt(0).toUpperCase() + name.slice(1) + " captions";
}

export function videoInfo(job: LessonJob) {
  const seconds = job.seconds ? Math.round(job.seconds) + " sec"
    : job.lesson?.mode === "notes" ? "Script length" : "Target " + job.duration + " sec";
  return `${seconds} · ${captionName(job.captionStyle)}`;
}

type StepKey = "write" | "check" | "plan" | "narrate" | "animate" | "save";
export type StepState = "done" | "current" | "upcoming";
export type VideoStep = { label: string; state: StepState };

const ORDER: StepKey[] = ["write", "check", "plan", "narrate", "animate", "save"];
const LABELS: Record<StepKey, string> = {
  write: "Writing the script",
  check: "Checking the script",
  plan: "Planning scenes",
  narrate: "Recording narration",
  animate: "Animating scenes",
  save: "Saving your video",
};

// Stage names come from the local worker, the hosted worker and its renderer,
// and may outlive a deployment. The order matches both pipelines.
const STAGES = new Map<string, StepKey>(Object.entries({
  "Writing the lesson": "write",
  "Writing your lesson": "write",
  "Checking a related lesson": "write",
  "Writing narration and planning diagrams": "write",
  "Using related reading to plan scenes": "write",
  "finding angles": "write",
  "writing hooks": "write",
  "judging hooks": "write",
  "writing script": "write",
  "checking script": "check",
  "Refining the narration": "check",
  "fact-checking": "check",
  "researching": "check",
  "Preparing scenes": "plan",
  "Preparing illustrations": "plan",
  "Preparing the renderer": "plan",
  "storyboarding": "plan",
  "painting the scenes": "plan",
  "Preparing diagrams and voice timing": "plan",
  "Recording narration": "narrate",
  "recording the voice": "narrate",
  "reusing the voice": "narrate",
  "Updating captions": "animate",
  "editing your video": "animate",
  "Checking playback": "save",
  "Preparing preview": "save",
  "Saving your video": "save",
  "uploading": "save",
} satisfies Record<string, StepKey>));

const animating = /^Animating scene [0-9]{1,2} of [0-9]{1,2}$/;

// An unknown stage keeps its place from the progress both workers report.
function stageStep(stage: string, progress: number): StepKey {
  if (animating.test(stage)) return "animate";
  return STAGES.get(stage) ?? (progress < 20 ? "write" : progress < 25 ? "check" : progress < 30 ? "plan"
    : progress < 43 ? "narrate" : progress < 97 ? "animate" : "save");
}

// A job only lists the work it actually needs. Caption and visual edits reuse
// the recorded narration; scripts, examples and prepared edits skip the writer.
// Writer output is always "generated" or a matched library lesson, so this
// choice does not change when the written script arrives mid-render.
function stepKeys(job: LessonJob): StepKey[] {
  if (job.captionOnly || job.visualOnly) return ["plan", "animate", "save"];
  const written = !job.lesson || job.lesson.mode === "generated" || !!job.lesson.matched;
  return written ? ORDER : ["plan", "narrate", "animate", "save"];
}

// The latest listed step at or before the reported stage, else the first one.
function currentIndex(job: LessonJob, keys: StepKey[]) {
  const reached = ORDER.indexOf(stageStep(job.stage, job.progress));
  let index = 0;
  keys.forEach((key, i) => {
    if (ORDER.indexOf(key) <= reached) index = i;
  });
  return index;
}

export function videoSteps(job: LessonJob): VideoStep[] {
  const keys = stepKeys(job);
  const current = job.status === "running" ? currentIndex(job, keys) : -1;
  const prepared = !keys.includes("write");
  return keys.map((key, i) => ({
    label: key === "plan" && prepared ? "Preparing scenes" : LABELS[key],
    state: job.status === "done" || (current >= 0 && i < current) ? "done" : i === current ? "current" : "upcoming",
  }));
}

export function progressText(job: LessonJob) {
  if (job.status !== "queued") {
    if (animating.test(job.stage)) return job.stage;
    return videoSteps(job).find((step) => step.state === "current")?.label ?? "In progress";
  }
  const position = job.queuePosition;
  if (!position || !Number.isInteger(position) || position < 1) return "Queued";
  if (position === 1) return "Next in line";
  return `Queued · ${position - 1} ${position === 2 ? "video" : "videos"} ahead`;
}

// Both pipelines usually take 30–90 seconds. Keep the estimate hedged.
export function waitHint(job: LessonJob) {
  return job.status === "queued" ? "Usually takes a minute or two once it starts." : "Usually takes a minute or two.";
}

export const NO_CHARGE_NOTE = "No credits were used for this attempt.";

// Only the store sets this flag, after it recorded the refund of the job's own charge.
export function refundNote(job: LessonJob) {
  return job.status === "failed" && job.refunded === true ? NO_CHARGE_NOTE : "";
}

// Jobs arrive newest first. Keep sibling edits together even if the original
// has been removed, without grouping unrelated videos that share a title.
export function versionGroups(jobs: LessonJob[]) {
  const root = new Map<string, string>();
  for (const { id, parentId } of [...jobs].reverse()) {
    root.set(id, parentId ? root.get(parentId) ?? parentId : id);
  }
  const groups = new Map<string, LessonJob[]>();
  for (const job of jobs) {
    const key = root.get(job.id)!;
    const group = groups.get(key);
    if (group) group.push(job);
    else groups.set(key, [job]);
  }
  return [...groups.values()];
}

export const libraryLocation = process.env.NEXT_PUBLIC_VIDLASH_OFFLINE === "1"
  ? "in this browser"
  : "in this account";
