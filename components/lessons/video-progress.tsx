import { Circle, CircleCheck, LoaderCircle } from "lucide-react";
import type { LessonJob } from "@/lib/lessons/types";
import { progressText, videoSteps } from "./lesson-info";
import styles from "./studio.module.css";

const spoken = { done: ", done", current: ", in progress", upcoming: ", not started" };

/** Honest stages for a queued or running video. Only the status line is live. */
export default function VideoProgress({ job }: { job: LessonJob }) {
  const queued = job.status === "queued";
  return (
    <>
      <div className={styles.build}>
        <div className={styles.frame} aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <ol className={styles.steps} aria-label="Steps">
          {videoSteps(job).map(({ label, state }) => {
            const Icon = state === "done" ? CircleCheck : state === "current" ? LoaderCircle : Circle;
            return (
              <li key={label} data-state={state} aria-current={state === "current" ? "step" : undefined}>
                <Icon size={18} aria-hidden="true" className={state === "current" ? styles.spin : undefined} />
                {label}
                <span className="sr-only">{spoken[state]}</span>
              </li>
            );
          })}
        </ol>
      </div>
      <div className={styles.progress}>
        <div>
          <span role="status">{progressText(job)}</span>
          {!queued && <span>{Math.round(job.progress)}%</span>}
        </div>
        <progress value={queued ? undefined : job.progress} max={100} aria-label="Video progress" />
      </div>
    </>
  );
}
