"use client";
import { memo, useState } from "react";
import {
  MAX_SCENES,
  MIN_SCENES,
  WORDS_PER_SECOND,
  estimateSeconds,
  wordCount,
} from "@/lib/canvas/presets";
import { sceneIssues } from "@/lib/canvas/validation";
import { useStudio } from "@/lib/canvas/store";
import { teachingStudio, NodeShell } from "./parts";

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
  const locked = status === "writing" || rewriting !== null;

  if (status === "writing" && !script) {
    return (
      <NodeShell step="03" title="Script" tone="busy" wide>
        <div className="vc-skeleton">
          {Array.from({ length: duration === 30 ? 4 : 6 }).map((_, i) => (
            <span key={i} />
          ))}
        </div>
        <p className="vc-hint" aria-live="polite">
          {stage && stage !== "queued" ? `${stage.charAt(0).toUpperCase()}${stage.slice(1)}…` : "Writing your script…"}
        </p>
      </NodeShell>
    );
  }

  if (!script) {
    return (
      <NodeShell step="03" title="Script" wide>
        <div className="vc-empty">
          <span>Choose a topic to write a script.</span>
        </div>
      </NodeShell>
    );
  }

  const target = duration * WORDS_PER_SECOND;
  const total = script.scenes.reduce((n, s) => n + wordCount(s.dialogue), 0);
  const pace = pacing(total, target);
  const seconds = script.scenes.reduce((n, s) => n + estimateSeconds(s.dialogue, speed), 0);
  const atMax = script.scenes.length >= MAX_SCENES;
  const atMin = script.scenes.length <= MIN_SCENES;

  return (
    <NodeShell
      step="03"
      title="Script"
      tone={status === "writing" ? "busy" : "default"}
      badge={`v${script.version} · ${script.scenes.length} scenes`}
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

      {status === "writing" && <p role="status">Rewriting script…</p>}
      <ol className="vc-scene-list nowheel">
        {script.scenes.map((scene, i) => {
          const issues = sceneIssues(scene, teachingStudio);
          const hintId = `scene-error-${i}`;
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
                readOnly={locked}
                aria-invalid={!!issues.dialogue}
                aria-describedby={issues.dialogue ? hintId : undefined}
                value={scene.dialogue}
                placeholder="Spoken narration"
                onChange={(e) => updateScene(scene.id, { dialogue: e.target.value })}
              />
              <input
                className="vc-field vc-field-small nodrag"
                aria-label={`Scene ${i + 1} ${teachingStudio ? "heading" : "visual cue"}`}
                readOnly={locked}
                aria-invalid={!!issues.visual}
                aria-describedby={issues.visual && !issues.dialogue ? hintId : undefined}
                value={scene.visual}
                placeholder={teachingStudio ? "Scene heading" : "What should we see?"}
                onChange={(e) => updateScene(scene.id, { visual: e.target.value })}
              />
              {(issues.dialogue || issues.visual) && (
                <p id={hintId} className="vc-warn" role="status">{issues.dialogue || issues.visual}</p>
              )}
              <div className="vc-row vc-scene-actions nodrag">
                <button
                  type="button"
                  aria-label={`Add scene below scene ${i + 1}`}
                  disabled={locked || atMax}
                  aria-describedby="vc-scene-limits"
                  onClick={() => {
                    addScene(i);
                    requestAnimationFrame(() => {
                      document.querySelector<HTMLTextAreaElement>(`[aria-label="Scene ${i + 2} dialogue"]`)?.focus();
                    });
                  }}
                >
                  {atMax ? `${MAX_SCENES}-scene limit reached` : "+ Scene below"}
                </button>
                {!teachingStudio && /^s\d+$/.test(scene.id) && (
                  <button
                    type="button"
                    disabled={rewriting !== null || status === "writing"}
                    onClick={async () => {
                      setRewriting(scene.id);
                      await rewriteScene(scene.id);
                      setRewriting(null);
                    }}
                  >
                    {rewriting === scene.id ? "Rewriting…" : "Rewrite line"}
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`Remove scene ${i + 1}`}
                  disabled={locked || atMin}
                  aria-describedby="vc-scene-limits"
                  onClick={() => {
                    if ((scene.dialogue.trim() || scene.visual?.trim()) &&
                      !window.confirm(`Remove scene ${i + 1}? Its narration and visual will be lost.`)) return;
                    removeScene(scene.id);
                    const next = Math.min(i + 1, script.scenes.length - 1);
                    requestAnimationFrame(() => {
                      document.querySelector<HTMLTextAreaElement>(`[aria-label="Scene ${next} dialogue"]`)?.focus();
                    });
                  }}
                >
                  {atMin ? `Keep at least ${MIN_SCENES} scenes` : "Remove"}
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="vc-hint" id="vc-scene-limits">
        {MIN_SCENES}–{MAX_SCENES} scenes. Check facts before sharing.
      </p>
    </NodeShell>
  );
}

export default memo(ScriptNode);
