import { useId } from "react";
import { ArrowRight, Play, RotateCcw } from "lucide-react";
import { IDEA_COST } from "@/lib/billing/pricing";
import styles from "./studio.module.css";

type Props = {
  label: "Make video" | "New version" | "Try again";
  pending: boolean;
  disabled: boolean;
  getCredits?: () => void;
};

export default function IdeaButton({ label, pending, disabled, getCredits }: Props) {
  const priceId = useId();
  const revision = label === "New version";
  const action = pending ? "Starting…" : getCredits ? "View plans" : label;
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
        {IDEA_COST} credits{getCredits && " to start"}
      </span>
      {!getCredits && revision && <ArrowRight size={16} aria-hidden="true" />}
    </button>
  );
}
