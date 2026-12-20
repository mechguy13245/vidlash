import Image from "next/image";
import { useRef, useState } from "react";
import { ArrowUpRight, CloudLightning, Croissant, Play, Rainbow, Thermometer, X } from "lucide-react";
import { EXAMPLES } from "@/lib/lessons/types";
import styles from "./studio.module.css";
import ui from "./composer.module.css";

// Each thumbnail repeats the first frame of public/lesson-previews/<index>.mp4:
// the opening scene heading and first caption page, with the spoken word first.
const posters = [
  { title: "How do rainbows form?", Icon: Rainbow, heading: "Find the sun", caption: ["To", "spot a rainbow,", "look toward"] },
  { title: "Why does thunder come after lightning?", Icon: CloudLightning, heading: "Flash, then boom", caption: ["You", "see lightning", "through a window."] },
  { title: "Why does metal feel colder than wood?", Icon: Thermometer, heading: "Two spoons", caption: ["Touch", "a", "metal spoon"] },
  { title: "What makes bread rise?", Icon: Croissant, heading: "A growing loaf", caption: ["How", "does a", "lump of wheat"] },
];

type Props = {
  index: number;
  disabled: boolean;
  onChoose: (question: string) => void;
};

export default function ExamplePreview({ index, disabled, onChoose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const [missing, setMissing] = useState(false);
  const [failed, setFailed] = useState(false);
  const { title, Icon, heading, caption: [spoken, rest, next] } = posters[index];
  const poster = `/api/examples/${index}`;

  function watch() {
    const video = player.current;
    if (!video) return;
    setFailed(false);
    if (!dialog.current?.open) dialog.current?.showModal();
    // Attach only the chosen file and play within the tap so sound is allowed.
    if (!missing) video.poster = poster;
    video.src = `/lesson-previews/${index}.mp4`;
    void video.play().catch((error) => {
      // Some browsers require a second tap on the native play button.
      if (error.name !== "NotAllowedError" && error.name !== "AbortError") setFailed(true);
    });
  }

  function stop() {
    const video = player.current;
    if (!video) return;
    video.pause();
    video.removeAttribute("src");
    video.load();
    setFailed(false);
  }

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        className={styles.sample}
        aria-label={`Watch ${title}`}
        aria-haspopup="dialog"
        onClick={watch}
      >
        <span className={`${styles.art} ${ui.poster}`}>
          <span className={ui.frameHeading} aria-hidden="true">{heading}</span>
          <span className={ui.frameArt}>
            {missing ? <Icon size={54} aria-hidden="true" /> : (
              <Image src={poster} alt="" width={240} height={240} unoptimized loading="eager" onError={() => setMissing(true)} />
            )}
          </span>
          <span className={ui.frameCaption} aria-hidden="true">
            <span><mark>{spoken}</mark> {rest}</span>
            <span>{next}</span>
          </span>
          <span className={ui.play}><Play size={15} aria-hidden="true" fill="currentColor" /></span>
        </span>
        <span className={styles.sampleTitle}>{title}</span>
      </button>
      <dialog
        ref={dialog}
        className={ui.preview}
        closedby="any"
        aria-labelledby={`example-${index}`}
        onClose={stop}
      >
        <header>
          <h2 id={`example-${index}`}>{title}</h2>
          <button className={styles.icon} type="button" aria-label="Close example" onClick={() => dialog.current?.close()}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <video
          ref={player}
          aria-label={title}
          controls
          playsInline
          preload="none"
          hidden={failed}
          onError={() => setFailed(true)}
        />
        {failed && (
          <div className={ui.failure}>
            <p role="status">Couldn’t play this example.</p>
            <button type="button" className={styles.secondary} onClick={watch}>Try again</button>
          </div>
        )}
        <button
          type="button"
          className={styles.primary}
          onClick={() => {
            dialog.current?.close();
            onChoose(EXAMPLES[index]);
          }}
        >
          Use this question <ArrowUpRight size={16} aria-hidden="true" />
        </button>
      </dialog>
    </>
  );
}
