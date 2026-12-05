"use client";
import type { Node, NodeProps } from "@xyflow/react";
import { memo } from "react";
import { isTalkingScene, sceneCost } from "@/lib/canvas/presets";
import { sceneInputHash, useStudio } from "@/lib/canvas/store";
import { Avatar, Credits, NodeShell, speak } from "./parts";

export type SceneNodeType = Node<{ sceneId: string }, "scene">;

const STAGE_LABEL = {
  voice: "Recording voice",
  visuals: "Painting visuals",
  clip: "Animating talking clip",
} as const;

function SceneNode({ data }: NodeProps<SceneNodeType>) {
  const scenes = useStudio((s) => s.script?.scenes);
  const character = useStudio((s) => s.character);
  const voice = useStudio((s) => s.voice);
  const updateScene = useStudio((s) => s.updateScene);
  const generateScene = useStudio((s) => s.generateScene);
  const credits = useStudio((s) => s.credits);

  const index = scenes?.findIndex((s) => s.id === data.sceneId) ?? -1;
  const scene = index >= 0 ? scenes![index] : null;
  if (!scene || !scenes) return null;

  const total = scenes.length;
  const talking = isTalkingScene(index, total);
  const cost = sceneCost(index, total);
  const hash = sceneInputHash(scene, character, voice);
  const busy = scene.status === "generating" || scene.status === "queued";
  const ready = scene.status === "ready";
  const stale = ready && scene.generatedHash !== hash;
  const blocked = character.kind === "custom" && !character.consent;
  const tone = busy ? "busy" : scene.status === "failed" ? "failed" : stale ? "stale" : ready ? "ready" : "default";
  const label = index === 0 ? "Hook" : index === total - 1 ? "Outro" : `Scene ${index + 1}`;

  return (
    <NodeShell
      step={`04.${index + 1}`}
      title={label}
      tone={tone}
      badge={talking ? "Talking clip" : "Voice + visual"}
    >
      <div className="vc-thumb">
        {scene.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={scene.image} alt="" />
        ) : busy ? null : (
          <div className="vc-thumb-empty">{scene.visual || "No visual cue yet"}</div>
        )}
        {(ready || stale) && (
          <span className="vc-thumb-avatar">
            <Avatar character={character} size={talking ? 46 : 34} talking={talking} />
          </span>
        )}
        {busy && (
          <div className="vc-thumb-busy">
            <span>{scene.status === "queued" ? "Queued" : STAGE_LABEL[scene.stage ?? "voice"]}</span>
            <div className="vc-progress">
              <span style={{ width: `${scene.progress}%` }} />
            </div>
          </div>
        )}
        {ready && scene.seconds && <span className="vc-thumb-time">{scene.seconds.toFixed(1)}s</span>}
      </div>

      <p className="vc-quote">“{scene.dialogue || "Empty scene: add dialogue in the Script node."}”</p>

      {stale && <p className="vc-stale">Out of date: the script, character or voice changed.</p>}
      {scene.status === "failed" && <p className="vc-error">{scene.error}. Credits were refunded.</p>}

      <label className="vc-label" htmlFor={`vc-visual-${scene.id}`}>
        Visual prompt
      </label>
      <textarea
        id={`vc-visual-${scene.id}`}
        className="vc-field vc-field-small nodrag"
        rows={2}
        value={scene.visual}
        onChange={(e) => updateScene(scene.id, { visual: e.target.value })}
      />

      <div className="vc-row nodrag">
        <button
          type="button"
          className={ready && !stale ? "vc-secondary" : "vc-primary vc-primary-small"}
          disabled={busy || blocked || !scene.dialogue.trim() || credits < cost}
          onClick={() => void generateScene(scene.id)}
          title={blocked ? "Confirm image rights in the Character node first" : undefined}
        >
          {ready ? (stale ? "Update scene" : "Redo this scene") : "Generate scene"}
          <Credits n={cost} />
        </button>
        {ready && (
          <button
            type="button"
            className="vc-ghost"
            onClick={() => speak(scene.dialogue, voice.voiceId, voice.speed)}
          >
            ▶ Listen
          </button>
        )}
      </div>
    </NodeShell>
  );
}

export default memo(SceneNode);
