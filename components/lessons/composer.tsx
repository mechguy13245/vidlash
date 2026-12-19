"use client";

import { useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { ArrowUpRight, ChevronDown, Clock3, FileText, MessageCircleQuestion, Play, CloudLightning, Croissant, Rainbow, Thermometer } from "lucide-react";
import { lengthIssue, titleIssue } from "@/lib/lessons/messages";
import { EXAMPLES, questionKey, type Catalog } from "@/lib/lessons/types";
import type { Draft, Submit } from "./lesson-studio";
import CaptionPicker from "./caption-picker";
import styles from "./studio.module.css";

const titles = [
  "How do rainbows form?",
  "Why does thunder come after lightning?",
  "Why does metal feel colder than wood?",
  "What makes bread rise?",
];

function ExampleArt({ index }: { index: number }) {
  const [missing, setMissing] = useState(false);
  const Icon = [Rainbow, CloudLightning, Thermometer, Croissant][index];
  return (
    <span className={styles.art}>
      {missing ? <Icon size={54} aria-hidden="true" /> : (
        <Image src={`/api/examples/${index}`} alt="" width={240} height={240}
          unoptimized loading="eager" onError={() => setMissing(true)} />
      )}
    </span>
  );
}

type Props = {
  catalog: Catalog;
  requestError?: ReactNode;
  initial: Draft;
  generation?: boolean;
  pending: boolean;
  submit: Submit;
  onDraft: (draft: Draft) => void;
};

export default function Composer({ catalog, requestError, initial, generation, pending, submit, onDraft }: Props) {
  const [draft, setDraft] = useState(initial);
  const topic = useRef<HTMLTextAreaElement>(null);
  const script = useRef<HTMLTextAreaElement>(null);
  const useNotes = draft.notes !== undefined;
  const isReference = catalog.some((group) =>
    group.questions.some((q) => questionKey(q) === questionKey(draft.prompt)),
  );
  const isExample = EXAMPLES.some((example) => questionKey(example) === questionKey(draft.prompt));
  const prompt =
    useNotes && !draft.prompt.trim()
      ? draft.notes?.trim().split(/\s+/).slice(0, 7).join(" ").slice(0, 100) || ""
      : draft.prompt.trim();
  const titleError = useNotes ? titleIssue(draft.prompt, true) : "";
  const issue = titleError || (useNotes
    ? lengthIssue(draft.notes ?? "", 2000, "script")
    : lengthIssue(draft.prompt, 1000, "question") ||
      (draft.prompt && prompt.length < 3 ? "Enter at least 3 characters." : ""));
  const valid = !issue && (useNotes ? Boolean(draft.notes?.trim()) : prompt.length >= 3);

  function change(next: Partial<Draft>) {
    const updated = { ...draft, ...next };
    setDraft(updated);
    onDraft(updated);
  }

  function toggleNotes() {
    change({
      prompt: draft.inactivePrompt ?? "",
      inactivePrompt: draft.prompt,
      notes: useNotes ? undefined : (draft.inactiveNotes ?? ""),
      inactiveNotes: useNotes ? draft.notes : undefined,
    });
    requestAnimationFrame(() => (useNotes ? topic : script).current?.focus());
  }

  return (
    <div className={styles.create}>
      <header className={styles.hero}>
        <h1>
          {useNotes ? "Your " : "What should we "}
          <em>
            {useNotes ? "script" : "explain?"}
            <svg aria-hidden="true" viewBox="0 0 220 15" preserveAspectRatio="none">
              <path d="M2 12Q69 -2 217 6Q136 4 13 14Z" fill="currentColor" />
            </svg>
          </em>
        </h1>
      </header>

      <form
        className={styles.composer}
        onSubmit={(event) => {
          event.preventDefault();
          if (valid && !pending && generation !== undefined)
            submit({ ...draft, prompt: prompt.length >= 3 ? prompt : "My explainer" });
        }}
      >
        {useNotes && (
          <input
            className={styles.titleInput}
            type="text"
            aria-label="Video title"
            aria-describedby={requestError ? undefined : "creation-hint"}
            aria-invalid={!!titleError}
            readOnly={pending}
            value={draft.prompt}
            placeholder="Video title (optional)"
            onChange={(event) => change({ prompt: event.target.value })}
          />
        )}
        <textarea
          key={useNotes ? "notes" : "topic"}
          className={styles.textarea}
          ref={useNotes ? script : topic}
          rows={useNotes ? 6 : 3}
          aria-label={useNotes ? "Narration script" : "Your prompt"}
          aria-describedby={requestError ? undefined : "creation-hint"}
          aria-invalid={Boolean(issue && !titleError)}
          readOnly={pending}
          placeholder={
            useNotes
              ? "Paste your narration. Start a new paragraph for each scene."
              : generation === false
                ? EXAMPLES[0]
                : "Why is the sky blue?"
          }
          value={useNotes ? draft.notes : draft.prompt}
          onChange={(event) =>
            change(useNotes ? { notes: event.target.value } : { prompt: event.target.value })
          }
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.nativeEvent.isComposing &&
              !event.shiftKey &&
              (!useNotes || event.ctrlKey || event.metaKey)
            ) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          required
        />
        <CaptionPicker
          value={draft.captionStyle}
          disabled={pending}
          onChange={(captionStyle) => change({ captionStyle })}
        />
        <div className={styles.bar}>
          <div className={styles.options}>
            {useNotes ? (
              <span className={styles.count}>{draft.notes?.length} / 2,000</span>
            ) : (
              <label className={styles.duration}>
                <Clock3 size={16} aria-hidden="true" />
                <span>{draft.duration} sec</span>
                <ChevronDown size={14} aria-hidden="true" />
                <select
                  aria-label="Target length"
                  disabled={pending}
                  value={draft.duration}
                  onChange={(event) => change({ duration: event.target.value === "60" ? 60 : 30 })}
                >
                  <option value={30}>30 seconds</option>
                  <option value={60}>60 seconds</option>
                </select>
              </label>
            )}
            <button type="button" className={styles.tool} disabled={pending} onClick={toggleNotes}>
              {useNotes ? (
                <MessageCircleQuestion aria-hidden="true" size={16} />
              ) : (
                <FileText aria-hidden="true" size={16} />
              )}
              {useNotes ? "Ask a question" : "Use my script"}
            </button>
          </div>
          <button
            type="submit"
            className={styles.primary}
            disabled={pending || !valid || generation === undefined}
          >
            <Play size={15} aria-hidden="true" fill="currentColor" />
            {pending ? "Starting…" : "Make video"}
          </button>
        </div>
      </form>
      {requestError}
      <div className={styles.hint} hidden={!!requestError} id="creation-hint" role="status" data-invalid={!!issue}>
        {issue || (useNotes
          ? "Length follows your script."
          : isReference
            ? "Includes sources"
            : generation === false && !isExample
              ? "Choose an example or paste a script."
              : "English narration · Captions · Vertical MP4")}
      </div>

      {!useNotes && (
        <section className={styles.samples} aria-labelledby="samples-title">
          <h2 id="samples-title">Examples</h2>
          <div className={styles.sampleGrid}>
            {EXAMPLES.map((example, index) => (
              <button
                className={styles.sample}
                key={example}
                type="button"
                disabled={pending}
                onClick={() => {
                  change({ prompt: example });
                  topic.current?.focus();
                }}
              >
                <ExampleArt index={index} />
                <span className={styles.sampleTitle}>
                  {titles[index] ?? example}
                  <ArrowUpRight size={16} aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
          <details className={styles.catalog}>
            <summary>
              {catalog.reduce((sum, group) => sum + group.questions.length, 0)} more topics with sources
              <ChevronDown size={17} aria-hidden="true" />
            </summary>
            <div>
              {catalog.map(({ subject, questions }) => (
                <section key={subject}>
                  <h3>{subject}</h3>
                  {questions.map((question) => (
                    <button
                      type="button"
                      key={question}
                      disabled={pending}
                      onClick={() => {
                        change({ prompt: question });
                        topic.current?.focus({ preventScroll: true });
                        topic.current?.scrollIntoView({ block: "center" });
                      }}
                    >
                      {question}
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </button>
                  ))}
                </section>
              ))}
            </div>
          </details>
        </section>
      )}
    </div>
  );
}
