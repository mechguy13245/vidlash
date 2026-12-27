import Image from "next/image";
import { useId } from "react";
import { Flame, Play } from "lucide-react";
import { DEFAULT_TEMPLATE, VIDEO_TEMPLATES, type VideoTemplate } from "@/lib/lessons/templates";
import VideoPreviewDialog from "./video-preview-dialog";
import styles from "./template-picker.module.css";

type Props = {
  value?: VideoTemplate;
  disabled: boolean;
  onChange: (template: VideoTemplate) => void;
};

export default function TemplatePicker({ value = DEFAULT_TEMPLATE, disabled, onChange }: Props) {
  const id = useId();
  return (
    <fieldset className={styles.picker} disabled={disabled}>
      <legend>Video template</legend>
      <div className={styles.choices}>
        {VIDEO_TEMPLATES.map((template) => (
          <div key={template.id} className={styles.card}>
            <VideoPreviewDialog
              title={template.title}
              src={template.preview + ".mp4"}
              kind="template"
              disabled={disabled}
              triggerLabel={`Preview ${template.name}`}
              triggerClassName={styles.thumbnail}
              action={{
                label: "Use this template",
                onChoose: () => {
                  if (value !== template.id) onChange(template.id);
                },
              }}
            >
              <Image src={template.preview + ".jpg"} width={360} height={640} alt="" unoptimized />
              <span className={styles.play} aria-hidden="true">
                <Play size={13} fill="currentColor" />
              </span>
            </VideoPreviewDialog>
            <label className={styles.choice}>
              <span className={styles.name}>
                <input
                  type="radio"
                  name={id}
                  value={template.id}
                  aria-label={`${template.name} template`}
                  aria-describedby={template.trending ? `${id}-trending-${template.id}` : undefined}
                  checked={value === template.id}
                  onChange={() => onChange(template.id)}
                />
                {template.name}
              </span>
              {template.trending && (
                <span id={`${id}-trending-${template.id}`} className={styles.trending}>
                  <Flame size={13} aria-hidden="true" /> Trending
                </span>
              )}
            </label>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
