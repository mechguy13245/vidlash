import { useId, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, X } from "lucide-react";
import ui from "./composer.module.css";

type Props = {
  title: string;
  src: string;
  language?: string;
  kind: "example" | "template";
  triggerLabel: string;
  triggerClassName: string;
  children: ReactNode;
  disabled?: boolean;
  action?: { label: string; onChoose: () => void };
};

export default function VideoPreviewDialog({
  title, src, language, kind, triggerLabel, triggerClassName, children, disabled, action,
}: Props) {
  const headingId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);

  function watch() {
    const modal = dialog.current;
    const video = player.current;
    if (!modal || !video) return;
    setFailed(false);
    if (!modal.open) modal.showModal();
    // Attach only the chosen file and play within the tap so sound is allowed.
    video.src = src;
    void video.play().catch((error) => {
      // When autoplay is refused, the native Play control remains available.
      if (modal.open && error.name !== "NotAllowedError" && error.name !== "AbortError") setFailed(true);
    });
  }

  function stop() {
    const video = player.current;
    if (!video || dialog.current?.open) return;
    video.pause();
    video.removeAttribute("src");
    video.load();
  }

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        className={triggerClassName}
        aria-label={triggerLabel}
        aria-haspopup="dialog"
        onClick={watch}
      >
        {children}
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
          <button
            className={ui.closePreview}
            type="button"
            aria-label={kind === "example" ? "Close example" : "Close template preview"}
            onClick={() => dialog.current?.close()}
          >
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
          onError={() => {
            if (dialog.current?.open) setFailed(true);
          }}
        />
        {failed && (
          <div className={ui.failure}>
            <p role="status">Couldn’t play this {kind}.</p>
            <button type="button" className={ui.previewAction} onClick={watch}>Try again</button>
          </div>
        )}
        {action && (
          <button
            type="button"
            className={ui.previewAction}
            disabled={disabled}
            onClick={() => {
              dialog.current?.close();
              action.onChoose();
            }}
          >
            {action.label} <ArrowUpRight size={16} aria-hidden="true" />
          </button>
        )}
      </dialog>
    </>
  );
}
