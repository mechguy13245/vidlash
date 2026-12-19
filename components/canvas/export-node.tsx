"use client";
import { memo, useState } from "react";
import Link from "next/link";
import DownloadLink from "@/components/download-link";
import { CAPTION_STYLES, LOCAL_CAPTIONS, PRESETS, RENDER_COST, studioCaptionStyle } from "@/lib/canvas/presets";
import CaptionPicker from "@/components/lessons/caption-picker";
import { assetsPlan, useStudio, videoInputHash } from "@/lib/canvas/store";
import { Chips, Credits, localStudio, NodeShell } from "./parts";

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

  const [unavailable, setUnavailable] = useState<string>();
  const writing = useStudio((s) => s.scriptStatus === "writing");
  const scenes = script?.scenes ?? [];
  const cost = RENDER_COST;
  const assetsReady = assetsPlan(script, assets, character).ready;
  const making = video.status === "making";
  const current = videoInputHash(script, character, settings.captionStyle, assets.doneRunId);
  const ready = video.status === "ready" && video.url;
  const stale = ready && video.madeFor !== current;
  const missing = ready && unavailable === video.url;
  // Local caption previews are interactive before assets are ready. Keep
  // their colors visible while the export button itself stays disabled.
  const locked = !localStudio && !assetsReady && !ready;
  const downloadLabel = `Download MP4${video.seconds ? " · " + Math.round(video.seconds) + "s" : ""}`;
  const who = character.kind === "preset" ? PRESETS.find((p) => p.id === character.presetId)?.name : character.name;

  return (
    <NodeShell step="05" title="Final video" output={false} tone={making ? "busy" : ready && !stale ? "ready" : locked ? "locked" : "default"} badge="9:16">
      {missing || video.status === "failed" ? (
        <div role="alert" className="vc-empty">
          <strong>{missing ? "Can’t play the saved video" : "The video didn’t finish"}</strong>
          <span>{missing ? "Try again or remake the video." : video.error}</span>
          {missing && <button type="button" className="vc-secondary nodrag" onClick={() => setUnavailable(undefined)}>Retry playback</button>}
          {localStudio && <Link className="underline" href="/#videos">Check My videos</Link>}
        </div>
      ) : ready ? (
        <div className="vc-final">
          <video key={video.url} src={video.url} poster={video.poster} controls playsInline aria-label="Final video" className="nodrag"
            onError={() => setUnavailable(video.url)} />
        </div>
      ) : (
        <div className="vc-empty vc-empty-screen">
          {making ? (
            <>
              <strong>{video.stage ? `${video.stage.charAt(0).toUpperCase()}${video.stage.slice(1)}…` : "Starting…"}</strong>
              <div className="vc-progress" role="progressbar" aria-label="Video progress" aria-valuenow={Math.round(video.progress)}>
                <span style={{ width: `${Math.max(4, video.progress)}%` }} />
              </div>
            </>
          ) : (
            <span>{assetsReady ? "Ready to export" : "Prepare assets first."}</span>
          )}
        </div>
      )}

      {localStudio ? (
        <CaptionPicker
          value={LOCAL_CAPTIONS[settings.captionStyle]}
          onChange={(style) => setExport({ captionStyle: studioCaptionStyle(style) })}
          disabled={making}
        />
      ) : (
        <>
          {script && (
            <div className="vc-row vc-meta">
              <span>{scenes.length} scenes · {who ?? "Character"}</span>
              <strong>{settings.captionStyle === "pop" ? "Bold Pop" : settings.captionStyle === "hormozi" ? "Hormozi" : "Minimal"}</strong>
            </div>
          )}
          <span className="vc-label">Captions</span>
          <Chips label="Caption style" value={settings.captionStyle} options={CAPTION_STYLES} onChange={(captionStyle) => setExport({ captionStyle })} />
        </>
      )}

      {(!ready || stale || missing) && (
        <button
          type="button"
          className="vc-primary nodrag"
          disabled={!script || (localStudio && character.kind === "custom") || writing || making || assets.status === "making" || !assetsReady}
          onClick={() => void makeVideo()}
        >
          {making ? "Making video…" : ready ? "Remake video" : "Make video"}
          {!making && assetsReady && <Credits n={cost} />}
        </button>
      )}
      {ready && !missing && (localStudio ? (
        <DownloadLink className="vc-secondary vc-download nodrag" href={video.url + "?download=1"}>{downloadLabel}</DownloadLink>
      ) : (
        <a className="vc-secondary vc-download nodrag" href={downloadUrl(video.url!)} download>{downloadLabel}</a>
      ))}
      {stale && <p className="vc-warn">This video doesn’t include your latest changes.</p>}
    </NodeShell>
  );
}

/** Cloudinary serves the file as an attachment with fl_attachment. */
function downloadUrl(url: string) {
  return url.includes("res.cloudinary.com") ? url.replace("/video/upload/", "/video/upload/fl_attachment/") : url;
}

export default memo(FinalVideoNode);
