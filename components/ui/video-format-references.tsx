import { SHOWCASE, clip } from "@/lib/showcase";
import styles from "../lessons/composer.module.css";

export default function VideoFormatReferences() {
  return (
    <details className={styles.formatReferences}>
      <summary>Video format references</summary>
      <ul>
        {SHOWCASE.map(({ id, topic }) => (
          <li key={id}>
            <a href={clip(id, 540, 0, 14)} target="_blank" rel="noopener noreferrer">
              {topic} <span className="sr-only">(opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
