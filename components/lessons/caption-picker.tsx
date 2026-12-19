import { useId } from "react";
import { CAPTION_STYLES, DEFAULT_CAPTION_STYLE, type CaptionStyle } from "@/lib/lessons/caption-styles";
import styles from "./caption-picker.module.css";

const choices = {
  pop: { name: "Pop", description: "Bold capitals with the spoken word in lime." },
  marker: { name: "Marker", description: "A purple highlight follows the spoken word." },
  classic: { name: "Classic", description: "White subtitles on a dark strip." },
};

type Props = {
  value?: CaptionStyle;
  disabled: boolean;
  onChange: (style: CaptionStyle) => void;
};

export default function CaptionPicker({ value = DEFAULT_CAPTION_STYLE, disabled, onChange }: Props) {
  const id = useId();
  return (
    <fieldset className={`${styles.picker} nodrag`} disabled={disabled}>
      <legend>Caption style</legend>
      <div className={styles.choices}>
        {CAPTION_STYLES.map((style) => (
          <label key={style} className={styles.choice}>
            <span className={styles.sample} data-style={style} aria-hidden="true">
              <span><span>Light</span> <span>bends</span></span>
            </span>
            <span className={styles.name}>
              <input
                type="radio"
                name={id}
                value={style}
                aria-describedby={id + style}
                checked={style === value}
                onChange={() => onChange(style)}
              />
              {choices[style].name}
              <span id={id + style} hidden>{choices[style].description}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
