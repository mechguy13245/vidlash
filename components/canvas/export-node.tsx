"use client";
import { memo } from "react";
import { CAPTION_STYLES, PRESETS, RENDER_COST } from "@/lib/canvas/presets";
import { assetsPlan, useStudio, videoInputHash } from "@/lib/canvas/store";
import { Chips, Credits, NodeShell } from "./parts";

/**
 * Step 05. Renders the ready assets (voice, images) with captions into the
 * final MP4. Needs every scene's assets to be up to date.
 */
function FinalVideoNode() {
  const script = useStudio((s) => s.script);
  const character = useStudio((s) => s.character);
  const settings = useStudio((s) => s.exportSettings);
  const setExport = useStudio((s) => s.setExport);
  const video = useStudio((s) => s.video);
  const makeVideo = useStudio((s) => s.makeVideo);
  const assets = useStudio((s) => s.assets);

  const scenes = script?.scenes ?? [];
  const cost = RENDER_COST;
  const assetsReady = assetsPlan(script, assets, character).ready;
  const making = video.status === "making";
  const current = videoInputHash(script, character, settings.captionStyle);
  const ready = video.status === "ready" && video.url;
  const stale = ready && video.madeFor !== current;
  const who = character.kind === "preset" ? PRESETS.find((p) => p.id === character.presetId)?.name : character.name;

  return (
    <NodeShell step="05" title="Final video" output={false} tone={making ? "busy" : ready && !stale ? "ready" : !assetsReady && !ready ? "locked" : "default"} badge="9:16">
      {ready ? (
        <div className="vc-final">
          <video key={video.url} src={video.url} poster={video.poster} controls playsInline className="nodrag" />
        </div>
      ) : (
        <div className="vc-empty vc-empty-screen">
          {making ? (
            <>
              <strong>{video.stage ? `${video.stage.charAt(0).toUpperCase()}${video.stage.slice(1)}…` : "Starting…"}</strong>
              <div className="vc-progress" aria-label="Video progress">
                <span style={{ width: `${Math.max(4, video.progress)}%` }} />
              </div>
              <span>Putting the scenes, voice and captions together. This takes a minute or two.</span>
            </>
          ) : (
            <>
              <strong>Your video appears here</strong>
              <span>{assetsReady ? "Assets are ready. Make the video." : "Opens when your assets are ready."}</span>
            </>
          )}
        </div>
      )}

      {script && (
        <div className="vc-row vc-meta">
          <span>
            {scenes.length} scenes · {who ?? "Character"}
          </span>
          <strong>{settings.captionStyle === "pop" ? "Bold Pop" : settings.captionStyle === "hormozi" ? "Hormozi" : "Minimal"}</strong>
        </div>
      )}

      <span className="vc-label">Captions</span>
      <Chips label="Caption style" value={settings.captionStyle} options={CAPTION_STYLES} onChange={(captionStyle) => setExport({ captionStyle })} />

      <button
        type="button"
        className="vc-primary nodrag"
        disabled={!script || making || !assetsReady || (Boolean(ready) && !stale)}
        onClick={() => void makeVideo()}
      >
        {making ? "Making your video…" : ready && !stale ? "Video is up to date" : ready ? "Remake video" : "Make my video"}
        {!making && assetsReady && (!ready || stale) && <Credits n={cost} />}
      </button>
      {ready && (
        <a className="vc-secondary vc-download nodrag" href={downloadUrl(video.url!)} download>
          ⬇ Download MP4{video.seconds ? ` · ${Math.round(video.seconds)}s` : ""}
        </a>
      )}
      <p className={stale || (script && !assetsReady) ? "vc-warn" : "vc-hint"}>
        {script && !assetsReady
          ? "Generate or update the assets in step 04 first."
          : stale
            ? "You changed the script, character or captions since this video was made."
            : "The render adds captions and motion to your assets."}
      </p>
    </NodeShell>
  );
}

/** Cloudinary serves the file as an attachment with fl_attachment. */
function downloadUrl(url: string) {
  return url.includes("res.cloudinary.com") ? url.replace("/video/upload/", "/video/upload/fl_attachment/") : url;
}

export default memo(FinalVideoNode);
