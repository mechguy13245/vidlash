import { useId } from "react";
import { ArrowRight, Play, RotateCcw } from "lucide-react";
import { IDEA_COST } from "@/lib/billing/pricing";
import styles from "./studio.module.css";

type Props = {
  label: "Make video" | "New version" | "Try again";
  pending: boolean;
  disabled: boolean;
  getCredits?: () => void;
  /** Credits this start spends; a caption-style-only version costs less. */
  cost?: number;
};

export default function IdeaButton({ label, pending, disabled, getCredits, cost = IDEA_COST }: Props) {
  const priceId = useId();
  const revision = label === "New version";
  const action = pending ? "Starting…" : getCredits ? "Get credits" : label;
  return (
    <button
      type={getCredits ? "button" : "submit"}
      className={revision ? styles.inkButton : styles.primary}
      disabled={pending || (!getCredits && disabled)}
      onClick={getCredits}
      aria-haspopup={getCredits ? "dialog" : undefined}
      aria-label={action}
      aria-describedby={priceId}
    >
      {!getCredits && label === "Make video" && <Play size={15} aria-hidden="true" fill="currentColor" />}
      {!getCredits && label === "Try again" && <RotateCcw size={17} aria-hidden="true" />}
      {action}
      <span id={priceId} className={styles.price}>
        {cost} credits{getCredits && " to start"}
      </span>
      {!getCredits && revision && <ArrowRight size={16} aria-hidden="true" />}
    </button>
  );
}
