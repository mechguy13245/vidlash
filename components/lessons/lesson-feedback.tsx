"use client";

import { useId, useRef, useState } from "react";
import { Check, CircleHelp, Flag, HeartCrack, ImageOff, ThumbsUp } from "lucide-react";
import { FEEDBACK, type LessonFeedback, type LessonScene } from "@/lib/lessons/types";
import styles from "./feedback.module.css";

const choices = {
  helpful: { label: "Helpful", Icon: ThumbsUp },
  unclear: { label: "Unclear", Icon: CircleHelp },
  inaccurate: { label: "Inaccurate", Icon: Flag },
  // The stored value stays "emotionally-inappropriate"; only the wording changed.
  "emotionally-inappropriate": { label: "Insensitive tone", Icon: HeartCrack },
  "misleading-visuals": { label: "Misleading visuals", Icon: ImageOff },
} satisfies Record<LessonFeedback, { label: string; Icon: typeof ThumbsUp }>;

type Choice = LessonFeedback | null;

type Props = {
  id: string;
  feedback?: LessonFeedback;
  scenes: LessonScene[];
  pending: boolean;
  onCorrect: (index: number, reason: string) => void;
};

export default function Feedback({ id, feedback, scenes, pending, onCorrect }: Props) {
  const label = useId();
  const disclosure = useId();
  const busy = useRef(false);
  const [saved, setSaved] = useState<Choice>();
  const [saving, setSaving] = useState(false);
  const [retry, setRetry] = useState<Choice>();
  const [scene, setScene] = useState(0);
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
        {FEEDBACK.map(value => {
          const { label, Icon } = choices[value];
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
      {selected === "inaccurate" && (
        <form
          className={styles.correction}
          onSubmit={event => {
            event.preventDefault();
            const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
            onCorrect(scene, reason);
          }}
        >
          <select aria-label="Scene to correct" value={scene} onChange={event => setScene(Number(event.target.value))}>
            {scenes.map((item, index) => (
              <option key={index} value={index}>Scene {index + 1} · {item.heading}</option>
            ))}
          </select>
          <p>{scenes[scene].narration}</p>
          <input name="reason" aria-label="What’s inaccurate?" placeholder="What’s inaccurate? (optional)" maxLength={300} />
          <button type="submit" disabled={pending}>Correct this scene</button>
        </form>
      )}
      {retry !== undefined && (
        <div role="alert" className={styles.error}>
          Couldn’t save feedback.
          <button type="button" onClick={() => void update(retry)}>Retry</button>
        </div>
      )}
    </div>
  );
}
