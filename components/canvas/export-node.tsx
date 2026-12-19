"use client";
import { memo, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { EXPORT_COST } from "@/lib/billing/pricing";
import { CAPTION_STYLES, LOCAL_CAPTIONS, PRESETS } from "@/lib/canvas/presets";
import { assetsPlan, currentPreviewId, useStudio } from "@/lib/canvas/store";
import { Chips, Credits, teachingStudio, NodeShell, StudioCaptionPicker } from "./parts";
import { useStudioBilling } from "./studio-billing";

/**
 * Step 05. Render the preview as part of the idea. A download always goes
 * through the billing flow, using the run that produced the current preview.
 */
function FinalVideoNode() {
  const { paid, balance, loading, exporting, exportFile } = useStudioBilling();
  const title = useStudio((s) => s.title);
  const script = useStudio((s) => s.script);
  const character = useStudio((s) => s.character);
  const settings = useStudio((s) => s.exportSettings);
  const setExport = useStudio((s) => s.setExport);
  const video = useStudio((s) => s.video);
  const makeVideo = useStudio((s) => s.makeVideo);
  const assets = useStudio((s) => s.assets);

  const [unavailable, setUnavailable] = useState<string>();
  const player = useRef<HTMLVideoElement>(null);
  const writing = useStudio((s) => s.scriptStatus === "writing");
  const scenes = script?.scenes ?? [];
  const assetsReady = assetsPlan(script, assets, character).ready;
  const making = video.status === "making";
  const previewRunId = assetsReady ? currentPreviewId(video, script, character, settings.captionStyle, assets) : undefined;
  const ready = video.status === "ready" && !!video.url;
  const stale = ready && !previewRunId;
  const missing = ready && unavailable === video.url;
  // Local caption previews are interactive before assets are ready. Keep
  // their colors visible while the preview button itself stays disabled.
  const locked = !teachingStudio && !assetsReady && !ready;
  const lockedDownload = !paid || balance === null || balance < EXPORT_COST;
  const who = character.kind === "preset" ? PRESETS.find((p) => p.id === character.presetId)?.name : character.name;
  const style = teachingStudio
    ? LOCAL_CAPTIONS[settings.captionStyle] ?? "pop"
    : CAPTION_STYLES.find((option) => option.id === settings.captionStyle)?.label ?? "Bold Pop";
  const captionLabel = style.charAt(0).toUpperCase() + style.slice(1);
  const length = video.seconds ? `${Math.round(video.seconds)}s` : "";
  useEffect(() => {
    if (stale) player.current?.pause();
  }, [stale]);

  return (
    <NodeShell step="05" title="Video preview" output={false} tone={making ? "busy" : stale ? "stale" : ready && !missing ? "ready" : locked ? "locked" : "default"}
      badge={ready && video.seconds ? `9:16 · ${Math.round(video.seconds)}s` : "9:16"}>
      {missing || video.status === "failed" ? (
        <div role="alert" className="vc-empty">
          <strong>{missing ? "Can’t play the saved video" : "The video didn’t finish"}</strong>
          <span>{missing ? "Try again or remake the video." : video.error}</span>
          {missing && <button type="button" className="vc-secondary nodrag" onClick={() => setUnavailable(undefined)}>Retry playback</button>}
          {teachingStudio && <Link className="underline" href="/#videos">Check My videos</Link>}
        </div>
      ) : ready ? (
        <div className="vc-final">
          {stale && <strong role="status" className="vc-previous">Previous render</strong>}
          <video
            key={video.runId}
            id="vc-preview"
            ref={player}
            src={video.url}
            poster={video.poster}
            controls
            controlsList="nodownload"
            playsInline
            preload="metadata"
            aria-label={stale ? "Previous render" : "Video preview"}
            className="nodrag"
            onContextMenu={(event) => event.preventDefault()}
            onError={() => setUnavailable(video.url)}
          />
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
            <span>{assetsReady ? "Ready to preview" : "Prepare assets first."}</span>
          )}
        </div>
      )}

      {teachingStudio ? (
        <StudioCaptionPicker />
      ) : (
        <>
          {script && (
            <div className="vc-row vc-meta">
              <span>{scenes.length} scenes · {who ?? "Character"}</span>
              <strong>{captionLabel}</strong>
            </div>
          )}
          <span className="vc-label">Captions</span>
          <Chips label="Caption style" value={settings.captionStyle} options={CAPTION_STYLES} onChange={(captionStyle) => setExport({ captionStyle })} />
        </>
      )}

      {stale && <p className="vc-warn">{assetsReady ? "Remake the preview" : "Update assets and remake the preview"} to include your changes before downloading.</p>}
      {(!ready || stale || missing) && (
        <button
          type="button"
          className="vc-primary nodrag"
          disabled={!script || (teachingStudio && character.kind === "custom") || writing || making || assets.status === "making" || !assetsReady}
          onClick={() => void makeVideo()}
        >
          {making ? "Making preview…" : ready ? "Remake preview" : "Make preview"}
          {!making && assetsReady && <Credits n={0} />}
        </button>
      )}
      {previewRunId && !missing && (
        <>
          <p className="vc-hint" id="vc-mp4-version">Script v{script?.version} · {captionLabel} captions{length && ` · ${length}`}</p>
          <button
            type="button"
            className="vc-secondary vc-download nodrag"
            disabled={loading || exporting || writing || assets.status === "making"}
            aria-busy={exporting}
            aria-haspopup={lockedDownload ? "dialog" : undefined}
            aria-describedby="vc-mp4-version vc-mp4-cost"
            onClick={() => void exportFile(previewRunId, "video.mp4", `${title}-${captionLabel}`, video.seconds)}
          >
            {lockedDownload && <LockKeyhole size={16} aria-hidden="true" />}
            {exporting ? "Downloading…" : "Download MP4"}
            {!exporting && <Credits n={EXPORT_COST} />}
          </button>
        </>
      )}
      <p className="vc-hint" id="vc-mp4-cost">
        {paid
          ? `Each MP4 download costs ${EXPORT_COST} credits, including repeat downloads.`
          : `MP4 downloads require a paid plan and cost ${EXPORT_COST} credits each.`}
      </p>
    </NodeShell>
  );
}

export default memo(FinalVideoNode);
