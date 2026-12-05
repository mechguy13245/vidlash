"use client";
import { Handle, Position } from "@xyflow/react";
import type { ReactNode } from "react";
import { PRESETS, VOICES } from "@/lib/canvas/presets";
import type { Character } from "@/lib/canvas/types";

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
  tone?: "default" | "busy" | "ready" | "stale" | "failed";
  input?: boolean;
  output?: boolean;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`vc-node vc-node-${tone} ${wide ? "vc-node-wide" : ""}`}>
      {input && <Handle type="target" position={Position.Left} isConnectable={false} />}
      <header className="vc-node-head">
        <span className="vc-step">{step}</span>
        <h2>{title}</h2>
        {badge && <span className="vc-node-badge">{badge}</span>}
      </header>
      <div className="vc-node-body">{children}</div>
      {output && <Handle type="source" position={Position.Right} isConnectable={false} />}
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
export function speak(text: string, voiceId: string, speed: number) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  const v = VOICES.find((x) => x.id === voiceId) ?? VOICES[0];
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  u.pitch = v.pitch;
  u.rate = v.rate * speed;
  const english = window.speechSynthesis
    .getVoices()
    .find((voice) => voice.lang.startsWith("en"));
  if (english) u.voice = english;
  window.speechSynthesis.speak(u);
  return true;
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window)
    window.speechSynthesis.cancel();
}

export function Credits({ n }: { n: number }) {
  return (
    <span className="vc-credits" title="Estimated credits">
      ◆ {n}
    </span>
  );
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
