"use client";
import { Handle, Position, useNodeId } from "@xyflow/react";
import type { ReactNode } from "react";
import { LOCAL_CAPTIONS, PRESETS, studioCaptionStyle } from "@/lib/canvas/presets";
import { useStudio } from "@/lib/canvas/store";
import type { Character } from "@/lib/canvas/types";
import { EXAMPLES } from "@/lib/lessons/types";
import CaptionPicker from "@/components/lessons/caption-picker";

export const teachingStudio = process.env.NEXT_PUBLIC_VIDLASH_OFFLINE === "1" ||
  process.env.NEXT_PUBLIC_VIDLASH_STUDIO_ENGINE === "teaching";

const EXAMPLE_LABELS = ["Rainbows", "Thunder", "Metal and wood", "Bread"];

/** The free science examples plus two human topics. */
const TOPIC_SUGGESTIONS = [
  ...EXAMPLES.map((topic, i) => ({ topic, label: EXAMPLE_LABELS[i] ?? topic })),
  { topic: "Why is money important?", label: "Money" },
  { topic: "How does Stoicism work?", label: "Stoicism" },
];

/** Chips that only fill the prompt; nothing starts until the user submits. */
export function TopicSuggestions() {
  const updateBrief = useStudio((s) => s.updateBrief);
  return (
    <div className="vc-examples nodrag" role="group" aria-label="Suggested topics">
      {TOPIC_SUGGESTIONS.map(({ topic, label }) => (
        <button key={topic} type="button" title={topic} onClick={() => updateBrief({ topic })}>
          {label}
        </button>
      ))}
    </div>
  );
}

/** Keep the Style and Video controls in sync, including restored drafts. */
export function StudioCaptionPicker() {
  const captionStyle = useStudio((s) => s.exportSettings.captionStyle);
  const setExport = useStudio((s) => s.setExport);
  const making = useStudio((s) => s.video.status === "making");
  return (
    <CaptionPicker
      value={LOCAL_CAPTIONS[captionStyle]}
      onChange={(style) => setExport({ captionStyle: studioCaptionStyle(style) })}
      disabled={making}
    />
  );
}

export function NodeShell({
  step,
  title,
  badge,
  tone = "default",
  input = true,
  output = true,
  wide = false,
  children,
}: {
  step: string;
  title: string;
  badge?: ReactNode;
  tone?: "default" | "busy" | "ready" | "stale" | "failed" | "locked";
  input?: boolean;
  output?: boolean;
  wide?: boolean;
  children: ReactNode;
}) {
  const nodeId = useNodeId();
  return (
    <div className={`vc-node vc-node-${tone} ${wide ? "vc-node-wide" : ""}`}>
      {nodeId && input && <Handle type="target" position={Position.Left} isConnectable={false} />}
      <header className="vc-node-head">
        <span className="vc-step">{step}</span>
        <h2>{title}</h2>
        {badge && <span className="vc-node-badge">{badge}</span>}
      </header>
      <div className="vc-node-body">{children}</div>
      {nodeId && output && <Handle type="source" position={Position.Right} isConnectable={false} />}
    </div>
  );
}

export function Avatar({
  character,
  size = 44,
  talking = false,
}: {
  character: Character;
  size?: number;
  talking?: boolean;
}) {
  const style = { width: size, height: size, fontSize: size * 0.5 };
  if (character.kind === "custom") {
    return (
      <span className={`vc-avatar ${talking ? "talking" : ""}`} style={style}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={character.image} alt={character.name} />
      </span>
    );
  }
  const p = PRESETS.find((x) => x.id === character.presetId) ?? PRESETS[0];
  return (
    <span
      className={`vc-avatar ${talking ? "talking" : ""}`}
      style={{
        ...style,
        background: `linear-gradient(140deg, ${p.gradient[0]}, ${p.gradient[1]})`,
      }}
      aria-hidden="true"
    >
      {p.emoji}
    </span>
  );
}

export function characterName(character: Character) {
  return character.kind === "custom"
    ? character.name || "Your character"
    : (PRESETS.find((p) => p.id === character.presetId)?.name ?? "Character");
}

/** Demo-only voice preview with the browser's speech engine. */

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window)
    window.speechSynthesis.cancel();
}

export function Credits({ n, toStart = false }: { n: number; toStart?: boolean }) {
  return <span className="vc-credits">{n === 0 ? "Included" : `${n} credits`}{toStart && " to start"}</span>;
}

export function Chips<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { id: T; label: string; hint?: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="vc-chips nodrag" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={String(o.id)}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          title={o.hint}
          className={value === o.id ? "active" : ""}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
