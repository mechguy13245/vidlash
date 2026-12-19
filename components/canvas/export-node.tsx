"use client";
import { memo, useState } from "react";
import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { EXPORT_COST } from "@/lib/billing/pricing";
import { CAPTION_STYLES, LOCAL_CAPTIONS, PRESETS, studioCaptionStyle } from "@/lib/canvas/presets";
import CaptionPicker from "@/components/lessons/caption-picker";
import { assetsPlan, currentPreviewId, useStudio } from "@/lib/canvas/store";
import { Chips, Credits, localStudio, NodeShell } from "./parts";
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
  const locked = !localStudio && !assetsReady && !ready;
  const lockedDownload = !paid || balance === null || balance < EXPORT_COST;
  const who = character.kind === "preset" ? PRESETS.find((p) => p.id === character.presetId)?.name : character.name;

  return (
    <NodeShell step="05" title="Video preview" output={false} tone={making ? "busy" : stale ? "stale" : ready && !missing ? "ready" : locked ? "locked" : "default"}
      badge={ready && video.seconds ? `9:16 · ${Math.round(video.seconds)}s` : "9:16"}>
      {missing || video.status === "failed" ? (
        <div role="alert" className="vc-empty">
          <strong>{missing ? "Can’t play the saved video" : "The video didn’t finish"}</strong>
          <span>{missing ? "Try again or remake the video." : video.error}</span>
          {missing && <button type="button" className="vc-secondary nodrag" onClick={() => setUnavailable(undefined)}>Retry playback</button>}
          {localStudio && <Link className="underline" href="/#videos">Check My videos</Link>}
        </div>
      ) : ready ? (
        <div className="vc-final">
          <video
            key={video.runId}
            src={video.url}
            poster={video.poster}
            controls
            controlsList="nodownload"
            playsInline
            preload="metadata"
            aria-label="Video preview"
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
          {making ? "Making preview…" : ready ? "Remake preview" : "Make preview"}
          {!making && assetsReady && <Credits n={0} />}
        </button>
      )}
      {previewRunId && !missing && (
        <button
          type="button"
          className="vc-secondary vc-download nodrag"
          disabled={loading || exporting || writing || assets.status === "making"}
          aria-busy={exporting}
          aria-haspopup={lockedDownload ? "dialog" : undefined}
          aria-describedby="vc-mp4-cost"
          onClick={() => void exportFile(previewRunId, "video.mp4", title)}
        >
          {lockedDownload && <LockKeyhole size={16} aria-hidden="true" />}
          {exporting ? "Downloading…" : "Download MP4"}
          {!exporting && <Credits n={EXPORT_COST} />}
        </button>
      )}
      {stale && <p className="vc-warn">Remake the preview to include your latest changes before downloading.</p>}
      <p className="vc-hint" id="vc-mp4-cost">
        {paid
          ? `Each MP4 download costs ${EXPORT_COST} credits, including repeat downloads.`
          : `MP4 downloads require a paid plan and cost ${EXPORT_COST} credits each.`}
      </p>
    </NodeShell>
  );
}

export default memo(FinalVideoNode);
