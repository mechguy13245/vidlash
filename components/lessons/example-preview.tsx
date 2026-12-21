"use client";

import Image from "next/image";
import { useId, useRef, useState } from "react";
import { ArrowUpRight, Play, X } from "lucide-react";
import type { LessonPreview } from "@/lib/lesson-previews";
import ui from "./composer.module.css";

type Props = {
  example: LessonPreview;
  disabled?: boolean;
  onChoose?: (question: string) => void;
};

export default function ExamplePreview({ example, disabled, onChoose }: Props) {
  const headingId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const { id, title, question, language } = example;
  const asset = `/lesson-previews/${id}`;

  function watch() {
    const video = player.current;
    if (!video) return;
    setFailed(false);
    if (!dialog.current?.open) dialog.current?.showModal();
    // Attach only the chosen file and play within the tap so sound is allowed.
    video.src = asset + ".mp4";
    void video.play().catch((error) => {
      // When autoplay is refused, the native Play control remains available.
      if (error.name !== "NotAllowedError" && error.name !== "AbortError") setFailed(true);
    });
  }

  function stop() {
    const video = player.current;
    if (!video) return;
    video.pause();
    video.removeAttribute("src");
    video.load();
  }

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        className={ui.sample}
        aria-label={`Watch ${title}`}
        aria-haspopup="dialog"
        onClick={watch}
      >
        <span className={ui.poster}>
          <Image src={asset + ".jpg"} alt="" width={360} height={640} unoptimized />
          <span className={ui.play}><Play size={15} aria-hidden="true" fill="currentColor" /></span>
        </span>
        <span className={ui.sampleTitle} lang={language}>{title}</span>
      </button>
      <dialog
        ref={dialog}
        className={ui.preview}
        closedby="any"
        aria-labelledby={headingId}
        onClose={stop}
      >
        <header>
          <h2 id={headingId} lang={language}>{title}</h2>
          <button className={ui.closePreview} type="button" aria-label="Close example" onClick={() => dialog.current?.close()}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <video
          ref={player}
          aria-label={title}
          lang={language}
          controls
          playsInline
          preload="none"
          hidden={failed}
          onError={() => setFailed(true)}
        />
        {failed && (
          <div className={ui.failure}>
            <p role="status">Couldn’t play this example.</p>
            <button type="button" className={ui.previewAction} onClick={watch}>Try again</button>
          </div>
        )}
        {onChoose && (
          <button
            type="button"
            className={ui.previewAction}
            onClick={() => {
              dialog.current?.close();
              onChoose(question);
            }}
          >
            Use this question <ArrowUpRight size={16} aria-hidden="true" />
          </button>
        )}
      </dialog>
    </>
  );
}
