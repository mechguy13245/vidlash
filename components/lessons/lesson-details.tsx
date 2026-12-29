"use client";

import { Component, createRef, useEffect, useId, useImperativeHandle, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  CircleAlert,
  Download,
  FileText,
  History,
  LoaderCircle,
  LockKeyhole,
  Pencil,
  Play,
  RotateCcw,
  Square,
} from "lucide-react";
import type { LessonJob } from "@/lib/lessons/types";
import type { useBilling } from "@/components/billing/use-billing";
import { exportCost, startCost, type ExportFile } from "@/lib/billing/pricing";
import { privateDraftActive, readPrivateTabDraft, writePrivateTabDraft } from "@/lib/private-draft-session";
import { CAPTION_STYLES, normalizeCaptionStyle, type CaptionStyle } from "@/lib/lessons/caption-styles";
import { lessonMessage, lengthIssue, titleIssue } from "@/lib/lessons/messages";
import type { Submit } from "./lesson-studio";
import SocialPanel from "./social-panel";
import CaptionPicker from "./caption-picker";
import { captionName, libraryLocation, refundNote, versionGroups, videoInfo, waitHint } from "./lesson-info";
import Feedback from "./lesson-feedback";
import IdeaButton from "./idea-button";
import VideoProgress from "./video-progress";
import styles from "./studio.module.css";

type Billing = Pick<ReturnType<typeof useBilling>, "exportFile" | "exporting" | "paid" | "loading"> &
  Partial<Pick<ReturnType<typeof useBilling>, "balance" | "openCreditPrompt">>;

type Props = {
  job: LessonJob;
  jobs: LessonJob[];
  pending: boolean;
  generation: boolean;
  billing: Billing;
  publishingEnabled?: boolean;
  refreshBilling?: () => Promise<void>;
  getCredits?: () => void;
  submit: Submit;
  cancel: () => Promise<void>;
  onEdit: () => void;
  requestError?: ReactNode;
  retryAvailable: boolean;
};

type LessonDraft = {
  captionStyle?: CaptionStyle;
  editing?: boolean;
  instruction?: string;
  notes?: string;
  review?: string;
  title?: string;
};

// Use the tab's private retry namespace so signing out clears these edits too.
function draftKey(id: string) {
  return `vidlash:retry:lesson:${id}`;
}

function readLessonDraft(id: string): LessonDraft {
  try {
    const draft = JSON.parse(readPrivateTabDraft(draftKey(id)) || "null");
    if (
      draft &&
      typeof draft === "object" &&
      !Array.isArray(draft) &&
      (draft.captionStyle === undefined || CAPTION_STYLES.includes(draft.captionStyle)) &&
      (draft.editing === undefined || typeof draft.editing === "boolean") &&
      [draft.instruction, draft.notes, draft.title, draft.review].every(
        (value) => value === undefined || typeof value === "string",
      )
    )
      return draft;
  } catch {
    /* Storage may be unavailable or contain an older draft. */
  }
  return {};
}

export function clearLessonDraft(id: string) {
  writePrivateTabDraft(draftKey(id));
}

export function hasLessonDraft(job: LessonJob, draft = readLessonDraft(job.id)) {
  return Boolean(
    draft.instruction?.trim() || draft.review ||
    (draft.notes !== undefined && draft.notes !== job.lesson?.scenes.map(scene => scene.narration).join("\n")) ||
    (draft.title !== undefined && draft.title !== job.lesson?.title) ||
    (draft.captionStyle && draft.captionStyle !== normalizeCaptionStyle(job.captionStyle))
  );
}

function VideoPlayer({
  id,
  title,
  player,
}: {
  id: string;
  title: string;
  player: RefObject<HTMLVideoElement | null>;
}) {
  const [failed, setFailed] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const videoRef = useRef<HTMLVideoElement>(null);
  const speedId = useId();
  const speeds = [0.75, 1, 1.25, 1.5, 2];
  const path = `/api/lessons/${id}`;
  useImperativeHandle<HTMLVideoElement | null, HTMLVideoElement | null>(player, () => videoRef.current);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.defaultPlaybackRate = playbackRate;
    video.playbackRate = playbackRate;
    video.preservesPitch = true;
  }, [failed, playbackRate]);
  return (
    <div className={styles.playerArea}>
      <div className={styles.player}>
        {failed ? (
          <div role="alert">
            <p>Video won’t play.</p>
            <button type="button" className={styles.secondary} onClick={() => setFailed(false)}>
              Retry playback
            </button>
          </div>
        ) : (
          /* Captions are part of the MP4. A second native track would overlay
             them when the viewer has automatic subtitles enabled. */
          <video
            ref={videoRef}
            controls
            controlsList="nodownload"
            playsInline
            preload="metadata"
            aria-label={title}
            aria-details="video-transcript"
            onError={() => setFailed(true)}
            onRateChange={(event) => setPlaybackRate(event.currentTarget.playbackRate)}
            poster={`${path}/poster.jpg`}
            src={`${path}/video.mp4`}
          />
        )}
      </div>
      <div className={styles.viewPreference}>
        <label htmlFor={speedId}>Playback speed</label>
        <select
          id={speedId}
          value={playbackRate}
          disabled={failed}
          aria-describedby={`${speedId}-help`}
          onChange={(event) => setPlaybackRate(Number(event.target.value))}
        >
          {!speeds.includes(playbackRate) && <option value={playbackRate}>{playbackRate}×</option>}
          {speeds.map((speed) => <option key={speed} value={speed}>{speed === 1 ? "1× (normal)" : `${speed}×`}</option>)}
        </select>
        <p id={`${speedId}-help`}>Changes playback speed only.</p>
      </div>
    </div>
  );
}

function ExportButton({ billing, job, file }: {
  billing: Billing;
  job: LessonJob;
  file: ExportFile;
}) {
  const priceId = useId();
  const [pending, setPending] = useState(false);
  const video = file === "video.mp4";
  const transcript = file === "transcript.txt";
  const label = video ? "Download MP4" : transcript ? "Download transcript" : "Download captions (.vtt)";
  const cost = exportCost(file);
  const Icon = !billing.paid ? LockKeyhole : transcript ? FileText : Download;
  return (
    <button
      type="button"
      className={video ? styles.primary : transcript ? styles.secondary : styles.captionExport}
      aria-label={label}
      aria-describedby={priceId}
      aria-busy={pending}
      aria-haspopup={!billing.paid ? "dialog" : undefined}
      disabled={billing.loading || billing.exporting || pending}
      onClick={async () => {
        setPending(true);
        try {
          const title = `${(job.lesson?.title || job.prompt).slice(0, 44)} ${captionName(job.captionStyle)}`;
          await billing.exportFile(job.id, file, title, job.seconds);
        } finally {
          setPending(false);
        }
      }}
    >
      {pending
        ? <LoaderCircle size={16} className={styles.spin} aria-hidden="true" />
        : <Icon size={16} aria-hidden="true" />}
      {pending ? "Downloading…" : label}
      <span className={styles.price} id={priceId}>
        {cost} {cost === 1 ? "credit" : "credits"}
        {!billing.paid && <span className="sr-only"> · Paid plan required</span>}
      </span>
    </button>
  );
}

function StopRender({ pending, cancel }: Pick<Props, "pending" | "cancel">) {
  const confirmation = useRef<HTMLDialogElement>(null);
  const [stopping, setStopping] = useState(false);
  return (
    <>
      <button
        type="button"
        className={styles.secondary}
        disabled={pending || stopping}
        aria-haspopup="dialog"
        onClick={() => confirmation.current?.showModal()}
      >
        <Square size={14} fill="currentColor" aria-hidden="true" />
        {stopping ? "Stopping…" : "Stop and remove"}
      </button>
      <dialog
        className={styles.stopDialog}
        ref={confirmation}
        aria-labelledby="stop-title"
        aria-describedby="stop-description"
      >
        <h2 id="stop-title">Stop this video?</h2>
        <p id="stop-description">
          This removes the unfinished video. Earlier versions stay. Credits are returned only if your video is still queued.
        </p>
        <div className={styles.actions}>
          <button type="button" className={styles.secondary} onClick={() => confirmation.current?.close()}>
            Keep making
          </button>
          <button
            type="button"
            className={styles.primary}
            disabled={pending || stopping}
            onClick={async () => {
              confirmation.current?.close();
              setStopping(true);
              try {
                await cancel();
              } finally {
                setStopping(false);
              }
            }}
          >
            Stop and remove
          </button>
        </div>
      </dialog>
    </>
  );
}

type ReaderProps = { ready: boolean; children: ReactNode };
type ReaderState = { textSize: "standard" | "large" | "largest" };
type ReadingPosition = { element: Element; top: number } | null;

// Keep the same native disclosure, focus and visible paragraph when the player
// arrives above it. Capture the position before React changes the layout.
class Reader extends Component<ReaderProps, ReaderState, ReadingPosition> {
  private panel = createRef<HTMLDetailsElement>();
  state: ReaderState = { textSize: "standard" };

  getSnapshotBeforeUpdate(previous: ReaderProps): ReadingPosition {
    const panel = this.panel.current;
    if (previous.ready || !this.props.ready || !panel?.open) return null;
    for (const element of panel.querySelectorAll("summary, [data-scene] > p")) {
      const { top, bottom } = element.getBoundingClientRect();
      if (bottom > 0 && top < window.innerHeight) return { element, top };
    }
    return null;
  }

  componentDidUpdate(_previous: ReaderProps, _state: ReaderState, position?: ReadingPosition) {
    if (position) {
      window.scrollBy({ top: position.element.getBoundingClientRect().top - position.top, behavior: "instant" });
    }
  }

  render() {
    return (
      <details ref={this.panel} className={styles.transcript} id="video-transcript" data-text-size={this.state.textSize}>
        <summary>
          {this.props.ready ? "Scenes and captions" : "Read while you wait"}
          <ChevronDown size={17} aria-hidden="true" />
        </summary>
        <div className={styles.viewPreference}>
          <label htmlFor="transcript-text-size">Transcript text size</label>
          <select
            id="transcript-text-size"
            value={this.state.textSize}
            aria-describedby="transcript-size-help"
            onChange={(event) => {
              const textSize = event.target.value;
              if (textSize === "standard" || textSize === "large" || textSize === "largest") this.setState({ textSize });
            }}
          >
            <option value="standard">Standard</option>
            <option value="large">Large</option>
            <option value="largest">Largest</option>
          </select>
          <p id="transcript-size-help">Adjusts the transcript below.</p>
        </div>
        {this.props.children}
      </details>
    );
  }
}

export default function LessonDetails({ job, jobs, generation, billing, publishingEnabled, refreshBilling, pending, getCredits, submit, cancel, onEdit, requestError, retryAvailable }: Props) {
  // A caption-style-only version costs less than a new idea; offer plans only
  // when the balance can't cover this particular start.
  const creditsFor = (cost: number) =>
    typeof billing.balance === "number" && billing.openCreditPrompt ? (billing.balance < cost ? billing.openCreditPrompt : undefined) : getCredits;
  const canRevise = generation || job.lesson?.mode === "sample" || job.lesson?.mode === "reference";
  const [draft, setDraft] = useState(() => readLessonDraft(job.id));
  const [storageBlocked, setStorageBlocked] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const editing = draft.editing || !canRevise;
  const { instruction = "", title, notes } = draft;
  function edit(changes: LessonDraft) {
    if (!privateDraftActive()) return;
    onEdit();
    const next = { ...draft, ...changes };
    setDraft(next);
    setStorageBlocked(!writePrivateTabDraft(draftKey(job.id), JSON.stringify(next)));
  }
  const storageWarning = storageBlocked && (
    <p role="status">Draft not saved. Copy your edits before leaving.</p>
  );
  const text = useRef<HTMLTextAreaElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const parent = jobs.find((item) => item.id === job.parentId && item.status === "done");
  const lesson = job.lesson;
  const originalStyle = normalizeCaptionStyle(job.captionStyle);
  const captionStyle = draft.captionStyle ?? originalStyle;
  const picker = (
    <CaptionPicker
      value={captionStyle}
      disabled={pending}
      onChange={(captionStyle) => edit({ captionStyle })}
    />
  );

  if (job.status === "failed") {
    const supplied = (!job.captionOnly && !job.visualOnly && lesson?.mode === "notes") || (draft.editing && notes !== undefined);
    const value = notes ?? (supplied && lesson ? lesson.scenes.map((scene) => scene.narration).join("\n") : job.prompt);
    const issue = lengthIssue(value, supplied ? 2000 : 1000, supplied ? "script" : "text") ||
      (value.trim().length < (supplied ? 1 : 2) && (supplied ? "Enter the narration." : "Enter at least 2 characters."));
    const missingParent = job.parentId && !parent && !supplied;
    // Announce the refund with the failure; keep it visible beside other alerts.
    const refunded = refundNote(job);
    return (
      <div className={styles.center}>
        <CircleAlert size={34} aria-hidden="true" />
        <h1>Video unfinished</h1>
        {requestError || (!missingParent && (
          <p role="alert">
            {lessonMessage(job.error, job.captionOnly ? "Try again or choose a different style." : "Try again or change the text below.")}
            {refunded && <span className={styles.refunded}> {refunded}</span>}
          </p>
        ))}
        {refunded && (requestError || missingParent) && <p className={styles.refunded}>{refunded}</p>}
        {missingParent ? (
          <p role="alert">
            The original video is unavailable. <a href="#new">Start a new video</a>.
          </p>
        ) : (
          <form
            className={styles.revise}
            onSubmit={(event) => {
              event.preventDefault();
              if (!retryAvailable && !pending && !issue)
                submit({
                  prompt: supplied ? title || lesson?.title || job.prompt : value,
                  duration: job.duration,
                  captionStyle,
                  captionOnly: supplied ? undefined : job.captionOnly,
                  parentId: parent?.id,
                  template: parent || supplied ? undefined : job.template,
                  notes: supplied ? value : undefined,
                });
            }}
          >
            {job.captionOnly && !supplied ? (
              <p>{lesson?.title}</p>
            ) : (
              <>
                <div className={styles.formHead}>
                  <label htmlFor="retry">
                    {supplied ? "Your script" : parent ? "Your instructions" : "Your prompt"}
                  </label>
                </div>
                <textarea
                  id="retry"
                  rows={supplied ? 6 : 3}
                  required
                  readOnly={pending}
                  aria-describedby={issue ? "retry-error" : undefined}
                  aria-invalid={!!issue}
                  value={value}
                  onChange={(event) => edit({ notes: event.target.value, editing: !!supplied })}
                />
              </>
            )}
            {picker}
            {storageWarning}
            {issue && <p id="retry-error" role="status" data-invalid="true">{issue}</p>}
            <div className={styles.reviseActions}>
              {!retryAvailable && (
                <IdeaButton label="Try again" pending={pending} disabled={!!issue}
                  cost={startCost(job.captionOnly && !supplied)} getCredits={creditsFor(startCost(job.captionOnly && !supplied))} />
              )}
              {parent && (
                <a href={`#watch/${parent.id}`} className={styles.secondary}>
                  Previous version
                </a>
              )}
            </div>
          </form>
        )}
      </div>
    );
  }

  const ready = job.status === "done" && !!lesson;
  const waiting = !ready && (
    <div className={styles.center}>
      <h1>{parent ? "Updating your video" : "Making your video"}</h1>
      <p className={styles.original}>{parent?.lesson?.title || job.prompt}</p>
      {parent && <p>{job.captionOnly ? captionName(job.captionStyle) : job.prompt}</p>}
      <VideoProgress job={job} />
      {requestError}
      <p>{waitHint(job)} You can leave this page — it keeps working. Find it in <a href="#videos">My videos</a>.</p>
      <div className={styles.actions}>
        {parent && (
          <a className={styles.secondary} href={`#watch/${parent.id}`}>
            Watch previous version
          </a>
        )}
        {(job.status === "queued" || job.status === "running") && (
          <StopRender pending={pending} cancel={cancel} />
        )}
      </div>
    </div>
  );
  const versions = ready
    ? versionGroups(jobs).find(group => group.includes(job))?.filter(item => item.status === "done").reverse() ?? []
    : [];
  const expires = new Date(Date.parse(job.createdAt) + 7 * 86400_000);
  const original = lesson?.scenes.map((scene) => scene.narration).join("\n") ?? "";
  const narration = notes ?? original;
  const name = title ?? lesson?.title ?? "";
  const showDraft = !editorOpen && !storageBlocked && hasLessonDraft(job, draft);

  function playScene(time: number) {
    const video = player.current;
    if (!video) return;
    video.currentTime = time;
    video.focus({ preventScroll: true });
    video.scrollIntoView({ block: "center", behavior: "instant" });
    void video.play().catch(() => {});
  }
  function editLine(index: number, reason?: string) {
    player.current?.pause();
    setEditorOpen(true);
    const review = reason === undefined ? undefined
      : `Scene ${index + 1} · Inaccurate${reason ? " — " + reason : ""}`;
    edit({ editing: true, review });
    requestAnimationFrame(() => {
      const editor = text.current;
      if (!editor) return;
      const lines = editor.value.split("\n");
      // A saved draft may already have extra paragraphs before this scene.
      const originalLine = lesson?.scenes[index]?.narration;
      const match = lines.findIndex(line => line === originalLine);
      const target = lines[index] === originalLine || match === -1 ? index : match;
      const start = lines.slice(0, target).reduce((sum, line) => sum + line.length + 1, 0);
      editor.focus();
      editor.setSelectionRange(start, start + (lines[target]?.length || 0));
      editor.scrollIntoView({ block: "center", behavior: "instant" });
    });
  }
  const textChanged = editing
    ? narration.trim() !== original.trim() || name.trim() !== lesson?.title
    : !!instruction.trim();
  // Videos rendered before the picker can be upgraded to Pop directly.
  const captionOnly = !textChanged && captionStyle !== job.captionStyle;
  const titleError = !captionOnly && editing && titleIssue(name);
  const issue = captionOnly ? "" : editing
    ? titleError || lengthIssue(narration, 2000, "script") || (!narration.trim() && "Enter the narration.")
    : lengthIssue(instruction, 1000, "request") ||
      (instruction && instruction.trim().length < 2 && "Enter at least 2 characters.");
  const valid = !issue && (textChanged || captionOnly);
  const links = lesson?.sources.filter((source) => {
    try {
      return ["http:", "https:"].includes(new URL(source).protocol);
    } catch {
      return false;
    }
  }) ?? [];

  const watch = ready && (
    <>
      <div className={styles.eyebrow}>
        {lesson.mode === "notes"
          ? "Your script"
          : lesson.matched ? "From the library"
          : lesson.mode === "generated"
            ? "Custom lesson"
            : lesson.mode === "reference"
              ? "With sources"
              : lesson.mode === "calculated"
                ? "Calculation"
                : "Example"}
      </div>
      <h1>{lesson.title}</h1>
      <p>
        {versions.length > 1 && `V${versions.indexOf(job) + 1} · `}
        {videoInfo(job)}
      </p>
      {lesson.mode === "generated" && (
        <p>
          AI-written — review {links.length ? (
            <>before sharing. Compare it with <a href={links[0]} target="_blank" rel="noopener noreferrer">the related reading</a>.</>
          ) : (
            <><button
              type="button"
              className={styles.inlineLink}
              onClick={() => {
                const panel = document.querySelector<HTMLDetailsElement>("#video-transcript");
                if (!panel) return;
                panel.open = true;
                panel.querySelector("summary")?.focus();
                panel.scrollIntoView({ block: "start" });
              }}
            >each scene</button> before sharing. No sources supplied.</>
          )}
        </p>
      )}
      <div className={styles.actions}>
        <ExportButton billing={billing} job={job} file="video.mp4" />
        {publishingEnabled &&
          <SocialPanel lesson={job.id} title={lesson.title} paid={billing.paid} refreshBilling={refreshBilling} />}
        <ExportButton billing={billing} job={job} file="transcript.txt" />
        <p>
          Saved {libraryLocation} for 7 days, until{" "}
          <time dateTime={expires.toISOString()}>
            {expires.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
          </time>{" "}
          — download to keep a copy.
          {!billing.loading && (billing.paid ? " Each download uses credits." : " Exports require a paid plan.")}
        </p>
      </div>
    </>
  );

  const editor = (ready || editorOpen || showDraft) && (
    <>
      <button
        type="button"
        className={styles.editorToggle}
        aria-label={ready ? "Edit video" : "Edit draft"}
        aria-describedby={showDraft ? "draft-status" : undefined}
        aria-controls="video-editor"
        aria-expanded={editorOpen}
        onClick={() => {
          if (!editorOpen) player.current?.pause();
          setEditorOpen(!editorOpen);
        }}
      >
        <Pencil size={16} aria-hidden="true" />
        {ready ? "Edit video" : "Edit draft"}
        {showDraft && <span id="draft-status">Draft saved</span>}
        <ChevronDown size={17} aria-hidden="true" />
      </button>
      <form
        className={styles.revise}
        id="video-editor"
        hidden={!editorOpen}
        onSubmit={(event) => {
          event.preventDefault();
          if (ready && !retryAvailable && valid && !pending)
            submit({
              prompt: captionOnly ? "Change caption style" : editing ? name : instruction,
              parentId: job.id,
              duration: job.duration,
              captionStyle,
              captionOnly: captionOnly || undefined,
              notes: editing && !captionOnly ? narration : undefined,
            });
        }}
      >
        <div className={styles.formHead}>
          <label htmlFor="revision">{editing ? "Edit narration" : "What would you change?"}</label>
          {ready && canRevise && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                player.current?.pause();
                edit({ editing: !editing });
                requestAnimationFrame(() => text.current?.focus());
              }}
            >
              <Pencil size={14} aria-hidden="true" />
              {editing ? "Request changes" : "Edit script"}
            </button>
          )}
        </div>
        {draft.review && <p className={styles.review}>{draft.review}</p>}
        {ready && editing && (
          <input
            type="text"
            aria-label="Video title"
            aria-describedby="revision-help"
            aria-invalid={!!titleError}
            className={styles.reviseTitle}
            value={name}
            readOnly={pending}
            onChange={(event) => edit({ title: event.target.value })}
            required
          />
        )}
        <textarea
          id="revision"
          ref={text}
          readOnly={pending}
          rows={editing ? 7 : 2}
          aria-invalid={!!issue && !titleError}
          value={editing ? narration : instruction}
          onChange={(event) =>
            edit(editing ? { notes: event.target.value } : { instruction: event.target.value })
          }
          placeholder={
            editing
              ? "Write your narration…"
              : generation
                ? "Add an example to scene 2"
                : "Make it shorter"
          }
          aria-describedby="revision-help"
          required={!captionOnly}
        />
        {ready && picker}
        <div className={styles.reviseActions}>
          <span id="revision-help" role="status" data-invalid={!!issue}>
            {issue || (!ready ? "Draft only. Make a new version when this video finishes."
              : captionOnly ? "Keeps narration and timing" : editing ? `${narration.length} / 2,000` : "Original saved")}
          </span>
          {ready && !retryAvailable && (
            <IdeaButton label="New version" pending={pending} disabled={!valid}
              cost={startCost(captionOnly)} getCredits={creditsFor(startCost(captionOnly))} />
          )}
        </div>
      </form>
      {storageWarning}
      {ready && requestError}
      {versions.length > 1 && (
        <nav aria-label="Video versions" className={styles.versions}>
          <History size={15} aria-hidden="true" /> Versions
          {versions.map((item, i) => (
            <a
              key={item.id}
              href={`#watch/${item.id}`}
              title={videoInfo(item)}
              aria-label={`Version ${i + 1}`}
              aria-current={job.id === item.id ? "page" : undefined}
            >
              {i + 1}
            </a>
          ))}
        </nav>
      )}
    </>
  );

  return (
    <section className={ready ? styles.result : styles.waiting}>
      {ready && parent && (
        <div className={styles.breadcrumb}>
          <a href={`#watch/${parent.id}`}>
            <RotateCcw size={16} aria-hidden="true" />
            Previous version
          </a>
        </div>
      )}
      <div className={ready ? styles.columns : undefined}>
        {ready && <VideoPlayer id={job.id} title={lesson.title} player={player} />}
        <div className={ready ? styles.details : undefined}>
          {ready ? watch : waiting}
          {editor}
          {lesson?.scenes.some((scene) => scene.narration.trim()) && (
            <Reader ready={ready}>
              {!ready && lesson.mode === "generated" && (
                <p className={styles.caution}>AI-written — review before sharing.</p>
              )}
              {lesson.scenes.map((scene, i) => (
                <div key={i} data-scene>
                  <div className={styles.sceneTools}>
                    <h2>
                      {i + 1}. {scene.heading}
                    </h2>
                    {ready && job.sceneStarts?.[i] !== undefined && (
                      <button type="button" onClick={() => playScene(job.sceneStarts![i])} aria-label={"Play scene " + (i + 1)}>
                        <Play size={13} fill="currentColor" aria-hidden="true" />
                        {Math.floor(job.sceneStarts[i] / 60)}:
                        {String(Math.floor(job.sceneStarts[i] % 60)).padStart(2, "0")}
                      </button>
                    )}
                    {(!ready || editorOpen) && narration === original && (
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => editLine(i)}
                        aria-label={"Edit scene " + (i + 1)}
                      >
                        <Pencil size={14} aria-hidden="true" />
                        Edit
                      </button>
                    )}
                  </div>
                  <p>{scene.narration}</p>
                </div>
              ))}
              {ready && (
                <>
                  <ExportButton billing={billing} job={job} file="captions.vtt" />
                  <div className={styles.playStart}>
                    <button type="button" className={styles.inkButton} onClick={() => playScene(0)}>
                      <Play size={13} fill="currentColor" aria-hidden="true" />
                      Play from start
                    </button>
                  </div>
                </>
              )}
            </Reader>
          )}
          {ready && !!links.length && (
            <details className={styles.transcript}>
              <summary>
                {lesson.mode === "reference" || lesson.mode === "calculated" ? "Sources" : "Related reading"}{" "}
                ({links.length})
                <ChevronDown size={17} aria-hidden="true" />
              </summary>
              {links.map((source, i) => (
                <a key={i} href={source} target="_blank" rel="noopener noreferrer" title={source}>
                  {i + 1}. {new URL(source).hostname.replace(/^www\./, "")}
                  <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              ))}
            </details>
          )}
          {ready && (
            <Feedback
              id={job.id}
              feedback={job.feedback}
              scenes={lesson.scenes}
              pending={pending}
              onCorrect={editLine}
            />
          )}
        </div>
      </div>
    </section>
  );
}
