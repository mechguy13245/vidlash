"use client";

import { useRef, useState, type MouseEvent, type ReactNode } from "react";
import {
  ArrowUpRight, AudioLines, Captions, ChevronDown, Clock3, FileText, MessageCircleQuestion, RectangleVertical, Shapes,
  SlidersHorizontal,
} from "lucide-react";
import { showPlans } from "@/components/billing/use-billing";
import { IDEA_COST, formatCreditUSD } from "@/lib/billing/pricing";
import { lengthIssue, titleIssue } from "@/lib/lessons/messages";
import { featuredPreviews, morePreviews } from "@/lib/lesson-previews";
import VideoFormatReferences from "@/components/ui/video-format-references";
import { EXAMPLES, questionKey, type Catalog } from "@/lib/lessons/types";
import type { Draft, Submit } from "./lesson-studio";
import { captionName } from "./lesson-info";
import CaptionPicker from "./caption-picker";
import ExamplePreview from "./example-preview";
import IdeaButton from "./idea-button";
import TemplatePicker from "./template-picker";
import styles from "./studio.module.css";
import ui from "./composer.module.css";

type Props = {
  catalog: Catalog;
  myVideos?: ReactNode;
  requestError?: ReactNode;
  retryAvailable?: boolean;
  initial: Draft;
  generation?: boolean;
  pending: boolean;
  getCredits?: () => void;
  submit: Submit;
  onDraft: (draft: Draft) => void;
};

export default function Composer({ catalog, myVideos, requestError, retryAvailable, initial, generation, pending, getCredits, submit, onDraft }: Props) {
  const [draft, setDraft] = useState(initial);
  const [showOptions, setShowOptions] = useState(false);
  const topic = useRef<HTMLTextAreaElement>(null);
  const script = useRef<HTMLTextAreaElement>(null);
  const useNotes = draft.notes !== undefined;
  const isReference = catalog.some((group) =>
    group.questions.some((q) => questionKey(q) === questionKey(draft.prompt)),
  );
  const isExample = [...featuredPreviews, ...morePreviews].some(
    ({ question }) => questionKey(question) === questionKey(draft.prompt),
  );
  const spanish = !useNotes && /¿|\b(?:in spanish|en español)\b/i.test(draft.prompt);
  const prompt =
    useNotes && !draft.prompt.trim()
      ? draft.notes?.trim().split(/\s+/).slice(0, 7).join(" ").slice(0, 100) || ""
      : draft.prompt.trim();
  const titleError = useNotes ? titleIssue(draft.prompt, true) : "";
  const issue = titleError || (useNotes
    ? lengthIssue(draft.notes ?? "", 2000, "script")
    : lengthIssue(draft.prompt, 1000, "question") ||
      (draft.prompt && prompt.length < 2 ? "Try a topic like AI or ask a question." : ""));
  const valid = !issue && (useNotes ? Boolean(draft.notes?.trim()) : prompt.length >= 2);
  const length = useNotes ? `${(draft.notes?.length ?? 0).toLocaleString("en-US")} / 2,000 characters` : `${draft.duration} sec`;

  function creditsHelp(event: MouseEvent<HTMLAnchorElement>) {
    // Open the plans dialog in place; a modified click still opens /pricing.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (showPlans()) event.preventDefault();
  }

  function change(next: Partial<Draft>) {
    const updated = { ...draft, ...next };
    setDraft(updated);
    onDraft(updated);
  }

  function chooseQuestion(question: string, undo = false) {
    // Keep the writer’s text through several consecutive example previews.
    if (question !== draft.prompt || undo) {
      const previous = (isExample || isReference) && draft.previousQuestion ? draft.previousQuestion : draft.prompt;
      change({ prompt: question, previousQuestion: undo ? undefined : previous });
    }
    topic.current?.focus({ preventScroll: true });
    topic.current?.scrollIntoView({ block: "center" });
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
      <header className={`${styles.hero} ${ui.headline}`}>
        <h1>
          {useNotes ? "Your " : "What do you want to "}
          <em>
            {useNotes ? "script" : "learn?"}
            <svg aria-hidden="true" viewBox="0 0 220 15" preserveAspectRatio="none">
              <path d="M2 12Q69 -2 217 6Q136 4 13 14Z" fill="currentColor" />
            </svg>
          </em>
        </h1>
        <p>{useNotes ? "Paste your narration to turn it into a video." : "Ask a question and preview a template before you create."}</p>
        <ul className={ui.features} aria-label="What you get">
          <li><RectangleVertical size={15} aria-hidden="true" />9:16 vertical</li>
          <li><AudioLines size={15} aria-hidden="true" />Narration</li>
          <li><Captions size={15} aria-hidden="true" />Captions</li>
          <li><Shapes size={15} aria-hidden="true" />Diagrams</li>
        </ul>
      </header>

      <form
        className={styles.composer}
        onSubmit={(event) => {
          event.preventDefault();
          if (!valid || pending || retryAvailable || generation === undefined) return;
          window.dispatchEvent(new CustomEvent("helion:analytics", { detail: { event: "video creation clicked" } }));
          submit({ ...draft, prompt: prompt.length >= 2 ? prompt : "My explainer" });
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
          aria-label={useNotes ? "Narration script" : "Your question"}
          enterKeyHint={useNotes ? "enter" : "go"}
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
        {!useNotes && draft.previousQuestion && (
          <button
            className={ui.restore}
            type="button"
            disabled={pending}
            onClick={() => chooseQuestion(draft.previousQuestion!, true)}
          >
            Undo question change
          </button>
        )}
        {!useNotes && (
          <TemplatePicker value={draft.template} disabled={pending} onChange={(template) => change({ template })} />
        )}
        <div className={`${styles.bar} ${ui.actions}`}>
          <button
            className={ui.tool}
            type="button"
            aria-controls="video-options"
            aria-expanded={showOptions}
            onClick={() => setShowOptions(!showOptions)}
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            Video options
          </button>
          <div id="video-options" className={ui.panel} hidden={!showOptions}>
            {!useNotes && (
              <div className={styles.options}>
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
              </div>
            )}
            <CaptionPicker
              value={draft.captionStyle}
              disabled={pending}
              onChange={(captionStyle) => change({ captionStyle })}
            />
          </div>
          <button type="button" className={ui.tool} disabled={pending} onClick={toggleNotes}>
            {useNotes ? (
              <MessageCircleQuestion aria-hidden="true" size={16} />
            ) : (
              <FileText aria-hidden="true" size={16} />
            )}
            {useNotes ? "Ask a question" : "Use my script"}
          </button>
          {/* Only a missing or invalid prompt looks disabled. With too few credits,
              a ready prompt gets the full-contrast "View plans" action. */}
          {!retryAvailable && (
            <IdeaButton
              label="Make video"
              pending={pending}
              disabled={!valid || generation === undefined}
              getCredits={valid ? getCredits : undefined}
            />
          )}
        </div>
      </form>
      {requestError}
      <div className={styles.hint}>
        <div hidden={!!requestError} id="creation-hint" className={ui.hint} data-invalid={!!issue}>
          {!issue && (
            <span>
              {length} · {captionName(draft.captionStyle)}
              {spanish && " · Spanish narration"}
              {" · "}{IDEA_COST} credits ({formatCreditUSD(IDEA_COST)}){" · "}
              <a href="/pricing" className={ui.creditsLink} aria-haspopup="dialog" onClick={creditsHelp}>
                How credits work
              </a>
            </span>
          )}
          <span role="status">
            {issue || (useNotes
              ? "Length follows your script."
              : isReference
                ? "Includes reading links."
                : isExample
                  ? "Uses the example lesson."
                  : generation === false
                    ? "For custom topics, try your own script."
                    : "Custom answers are checked by automated review and link sources when available.")}
          </span>
        </div>
      </div>

      {myVideos}

      {!useNotes && (
        <section id="examples" className={styles.samples} aria-labelledby="samples-title">
          <h2 id="samples-title">Made with VidLash</h2>
          <div className={styles.sampleGrid}>
            {featuredPreviews.map((example) => (
              <ExamplePreview key={example.id} example={example} disabled={pending} onChoose={chooseQuestion} />
            ))}
          </div>
          <details className={ui.morePreviews}>
            <summary>More VidLash videos</summary>
            <div className={styles.sampleGrid}>
              {morePreviews.map((example) => (
                <ExamplePreview key={example.id} example={example} disabled={pending} onChoose={chooseQuestion} />
              ))}
            </div>
          </details>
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
                      onClick={() => chooseQuestion(question)}
                    >
                      {question}
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </button>
                  ))}
                </section>
              ))}
            </div>
          </details>
          <VideoFormatReferences />
        </section>
      )}
    </div>
  );
}
