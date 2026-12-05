"use client";
import { memo } from "react";
import { CAPTION_STYLES, COST, MUSIC_TRACKS } from "@/lib/canvas/presets";
import { sceneInputHash, useStudio } from "@/lib/canvas/store";
import { Chips, Credits, NodeShell } from "./parts";
import PreviewPlayer from "./preview-player";

function ExportNode() {
  const script = useStudio((s) => s.script);
  const character = useStudio((s) => s.character);
  const voice = useStudio((s) => s.voice);
  const settings = useStudio((s) => s.exportSettings);
  const setExport = useStudio((s) => s.setExport);

  const scenes = script?.scenes ?? [];
  const ready = scenes.filter(
    (s) => s.status === "ready" && s.generatedHash === sceneInputHash(s, character, voice),
  );
  const allReady = scenes.length > 0 && ready.length === scenes.length;
  const previewable = scenes.length > 0 && scenes.every((s) => s.status === "ready");

  return (
    <NodeShell
      step="05"
      title="Render & export"
      output={false}
      tone={allReady ? "ready" : "default"}
      badge="9:16"
    >
      <div className="vc-row vc-meta">
        <span>Scenes ready</span>
        <strong>
          {ready.length}/{scenes.length || "–"}
        </strong>
      </div>

      {previewable ? (
        <PreviewPlayer scenes={scenes} character={character} settings={settings} />
      ) : (
        <div className="vc-empty vc-empty-screen">
          <strong>Preview appears here</strong>
          <span>Generate every scene to watch the full cut.</span>
        </div>
      )}

      <span className="vc-label">Captions</span>
      <Chips
        label="Caption style"
        value={settings.captionStyle}
        options={CAPTION_STYLES}
        onChange={(captionStyle) => setExport({ captionStyle })}
      />

      <div className="vc-row nodrag">
        <label className="vc-check">
          <input
            type="checkbox"
            checked={settings.music}
            onChange={(e) => setExport({ music: e.target.checked })}
          />
          Background music
        </label>
        <select
          className="vc-field vc-field-small"
          aria-label="Music track"
          disabled={!settings.music}
          value={settings.musicTrack}
          onChange={(e) => setExport({ musicTrack: e.target.value })}
        >
          {MUSIC_TRACKS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </div>
      <label className="vc-label" htmlFor="vc-volume">
        Music volume · {settings.volume}%
      </label>
      <input
        id="vc-volume"
        className="vc-range nodrag"
        type="range"
        min={0}
        max={60}
        step={5}
        disabled={!settings.music}
        value={settings.volume}
        onChange={(e) => setExport({ volume: Number(e.target.value) })}
      />

      <button type="button" className="vc-primary nodrag" disabled title="Rendering connects in Milestone 5">
        Render MP4 <Credits n={COST.render} />
      </button>
      <p className="vc-hint">
        {allReady
          ? "Final MP4 rendering connects with the backend. The preview above is the real layout."
          : "Out-of-date or missing scenes must be generated before rendering."}
      </p>
    </NodeShell>
  );
}

export default memo(ExportNode);
