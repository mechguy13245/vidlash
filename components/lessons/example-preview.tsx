"use client";

import Image from "next/image";
import { Play } from "lucide-react";
import type { LessonPreview } from "@/lib/lesson-previews";
import VideoPreviewDialog from "./video-preview-dialog";
import ui from "./composer.module.css";

type Props = {
  example: LessonPreview;
  disabled?: boolean;
  onChoose?: (question: string) => void;
};

export default function ExamplePreview({ example, disabled, onChoose }: Props) {
  const { id, title, question, language } = example;
  const asset = `/lesson-previews/${id}`;

  return (
    <VideoPreviewDialog
      title={title}
      src={asset + ".mp4"}
      kind="example"
      language={language}
      disabled={disabled}
      action={onChoose && { label: "Use this question", onChoose: () => onChoose(question) }}
      triggerLabel={`Watch ${title}`}
      triggerClassName={ui.sample}
    >
      <span className={ui.poster}>
        <Image src={asset + ".jpg"} alt="" width={360} height={640} unoptimized />
        <span className={ui.play}><Play size={15} aria-hidden="true" fill="currentColor" /></span>
      </span>
      <span className={ui.sampleTitle} lang={language}>{title}</span>
    </VideoPreviewDialog>
  );
}
