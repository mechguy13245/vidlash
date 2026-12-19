"use client";

import { useId, useRef, useState } from "react";
import { Check, CircleHelp, Flag, ThumbsUp } from "lucide-react";
import type { LessonFeedback } from "@/lib/lessons/types";
import styles from "./feedback.module.css";

const choices = [
  { value: "helpful", label: "Helpful", Icon: ThumbsUp },
  { value: "unclear", label: "Unclear", Icon: CircleHelp },
  { value: "inaccurate", label: "Inaccurate", Icon: Flag },
] as const;

type Choice = LessonFeedback | null;

export default function Feedback({ id, feedback }: { id: string; feedback?: LessonFeedback }) {
  const label = useId();
  const disclosure = useId();
  const busy = useRef(false);
  const [saved, setSaved] = useState<Choice>();
  const [saving, setSaving] = useState(false);
  const [retry, setRetry] = useState<Choice>();
  const selected = saved === undefined ? feedback : saved;
  const selectedButton = useRef<HTMLButtonElement>(null);

  async function update(value: Choice) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setRetry(undefined);
    try {
      const response = await fetch(`/api/lessons/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedback: value }),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok || (await response.json()).feedback !== value) {
        setRetry(value);
        return;
      }
      setSaved(value);
    } catch {
      setRetry(value);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <div className={styles.feedback} role="group" aria-labelledby={label} aria-describedby={disclosure}>
      <div className={styles.heading}>
        <span id={label}>How was this lesson?</span>
        <span role="status" aria-atomic="true" className={styles.status}>
          {saving ? "Saving…" : saved === undefined || retry !== undefined ? "" : saved ? "Saved" : "Cleared"}
        </span>
        {selected && (
          <button
            type="button"
            className={styles.clear}
            aria-label="Clear feedback"
            aria-disabled={saving}
            onClick={() => {
              if (busy.current) return;
              selectedButton.current?.focus({ preventScroll: true });
              void update(null);
            }}
          >
            Clear
          </button>
        )}
      </div>
      <div className={styles.options}>
        {choices.map(({ value, label, Icon }) => {
          const active = selected === value;
          const Mark = active ? Check : Icon;
          return (
            <button
              key={value}
              ref={active ? selectedButton : undefined}
              type="button"
              aria-pressed={active}
              aria-disabled={saving}
              onClick={() => void update(active ? null : value)}
            >
              <Mark size={15} aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>
      <p className="sr-only" id={disclosure}>Feedback is saved with this video.</p>
      {retry !== undefined && (
        <div role="alert" className={styles.error}>
          Couldn’t save feedback.
          <button type="button" onClick={() => void update(retry)}>Retry</button>
        </div>
      )}
    </div>
  );
}
