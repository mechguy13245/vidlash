import { normalizeCaptionStyle, type CaptionStyle } from "@/lib/lessons/caption-styles";
import { progressLabel } from "@/lib/lessons/messages";
import type { LessonJob } from "@/lib/lessons/types";

export function captionName(style?: CaptionStyle) {
  const name = normalizeCaptionStyle(style);
  return name.charAt(0).toUpperCase() + name.slice(1) + " captions";
}

export function videoInfo(job: LessonJob) {
  const seconds = job.seconds ? Math.round(job.seconds) + " sec"
    : job.lesson?.mode === "notes" ? "Script length" : "Target " + job.duration + " sec";
  return `${seconds} · ${captionName(job.captionStyle)} · #${job.id.slice(0, 8)}`;
}

export function progressText(job: LessonJob) {
  if (job.status !== "queued") return progressLabel(job.stage);
  const position = job.queuePosition;
  if (!position || !Number.isInteger(position) || position < 1) return "Queued";
  if (position === 1) return "Next in line";
  return `Queued · ${position - 1} ${position === 2 ? "video" : "videos"} ahead`;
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
