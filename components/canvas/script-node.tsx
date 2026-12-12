"use client";
import { memo, useState } from "react";
import {
  MAX_SCENES,
  MIN_SCENES,
  WORDS_PER_SECOND,
  estimateSeconds,
  wordCount,
} from "@/lib/canvas/presets";
import { useStudio } from "@/lib/canvas/store";
import { NodeShell } from "./parts";

function pacing(words: number, target: number) {
  const ratio = words / target;
  if (ratio < 0.8) return { tone: "short", text: `Too short · add ~${Math.round(target - words)} words` };
  if (ratio > 1.15) return { tone: "long", text: `Too long · trim ~${Math.round(words - target)} words` };
  return { tone: "good", text: "On pace" };
}

function ScriptNode() {
  const script = useStudio((s) => s.script);
  const status = useStudio((s) => s.scriptStatus);
  const duration = useStudio((s) => s.brief.duration);
  const speed = useStudio((s) => s.voice.speed);
  const updateScene = useStudio((s) => s.updateScene);
  const addScene = useStudio((s) => s.addScene);
  const removeScene = useStudio((s) => s.removeScene);
  const rewriteScene = useStudio((s) => s.rewriteScene);
  const stage = useStudio((s) => s.scriptStage);
  const [rewriting, setRewriting] = useState<string | null>(null);

  if (status === "writing" && !script) {
    return (
      <NodeShell step="03" title="Script" tone="busy" wide>
        <div className="vc-skeleton">
          {Array.from({ length: duration === 30 ? 4 : 6 }).map((_, i) => (
            <span key={i} />
          ))}
        </div>
        <p className="vc-hint" aria-live="polite">
          {stage && stage !== "queued" ? `${stage.charAt(0).toUpperCase()}${stage.slice(1)}…` : "Writing a hook-first script…"}
        </p>
      </NodeShell>
    );
  }

  if (!script) {
    return (
      <NodeShell step="03" title="Script" wide>
        <div className="vc-empty">
          <strong>No script yet.</strong>
          <span>Type a topic in the Topic node and hit “Write my script”.</span>
        </div>
      </NodeShell>
    );
  }

  const target = duration * WORDS_PER_SECOND;
  const total = script.scenes.reduce((n, s) => n + wordCount(s.dialogue), 0);
  const pace = pacing(total, target);
  const seconds = script.scenes.reduce((n, s) => n + estimateSeconds(s.dialogue, speed), 0);

  return (
    <NodeShell
      step="03"
      title="Script"
      tone={status === "writing" ? "busy" : "default"}
      badge={`v${script.version}`}
      wide
    >
      <div className={`vc-pace vc-pace-${pace.tone}`}>
        <div className="vc-pace-bar">
          <span style={{ width: `${Math.min(100, (total / target) * 100)}%` }} />
          <i style={{ left: `${Math.min(100, (1 / 1.15) * 100)}%` }} />
        </div>
        <div className="vc-row">
          <strong>{pace.text}</strong>
          <span>
            {total}/{Math.round(target)} words · ~{Math.round(seconds)}s
          </span>
        </div>
      </div>

      <ol className="vc-scene-list nowheel">
        {script.scenes.map((scene, i) => {
          const words = wordCount(scene.dialogue);
          const sec = estimateSeconds(scene.dialogue, speed);
          const off = sec < 4 || sec > 11;
          return (
            <li key={scene.id}>
              <div className="vc-row">
                <span className="vc-scene-tag">
                  {i === 0 ? "HOOK" : i === script.scenes.length - 1 ? "OUTRO" : `SCENE ${i + 1}`}
                </span>
                <span className={off ? "vc-warn" : "vc-muted"}>
                  {words} words · ~{sec.toFixed(1)}s
                </span>
              </div>
              <textarea
                className="vc-field nodrag"
                rows={3}
                aria-label={`Scene ${i + 1} dialogue`}
                value={scene.dialogue}
                placeholder="What the character says"
                onChange={(e) => updateScene(scene.id, { dialogue: e.target.value })}
              />
              <input
                className="vc-field vc-field-small nodrag"
                aria-label={`Scene ${i + 1} visual cue`}
                value={scene.visual}
                placeholder="Visual cue: what we see"
                onChange={(e) => updateScene(scene.id, { visual: e.target.value })}
              />
              <div className="vc-row vc-scene-actions nodrag">
                <button
                  type="button"
                  disabled={script.scenes.length >= MAX_SCENES}
                  onClick={() => addScene(i)}
                >
                  + Scene below
                </button>
                {/^s\d+$/.test(scene.id) && (
                  <button
                    type="button"
                    disabled={rewriting !== null || status === "writing"}
                    onClick={async () => {
                      setRewriting(scene.id);
                      await rewriteScene(scene.id);
                      setRewriting(null);
                    }}
                  >
                    {rewriting === scene.id ? "Rewriting…" : "Punch it up"}
                  </button>
                )}
                <button
                  type="button"
                  disabled={script.scenes.length <= MIN_SCENES}
                  onClick={() => removeScene(scene.id)}
                >
                  Remove
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="vc-hint">
        {MIN_SCENES}–{MAX_SCENES} scenes. Edit freely: nothing is voiced until you generate assets.
      </p>
    </NodeShell>
  );
}

export default memo(ScriptNode);
