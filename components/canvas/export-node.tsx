"use client";
import { memo } from "react";
import { CAPTION_STYLES, PRESETS, videoCost } from "@/lib/canvas/presets";
import { useStudio, videoInputHash } from "@/lib/canvas/store";
import { Chips, Credits, NodeShell } from "./parts";

/**
 * The last step. "Make my video" approves the script and character; the
 * voice, visuals and the final MP4 are made only then, in one job.
 */
function FinalVideoNode() {
  const script = useStudio((s) => s.script);
  const character = useStudio((s) => s.character);
  const settings = useStudio((s) => s.exportSettings);
  const setExport = useStudio((s) => s.setExport);
  const video = useStudio((s) => s.video);
  const makeVideo = useStudio((s) => s.makeVideo);
  const credits = useStudio((s) => s.credits);

  const scenes = script?.scenes ?? [];
  const cost = videoCost(scenes.length);
  const making = video.status === "making";
  const current = videoInputHash(script, character, settings.captionStyle);
  const ready = video.status === "ready" && video.url;
  const stale = ready && video.madeFor !== current;
  const blocked = character.kind === "custom" && !character.consent;
  const empty = scenes.some((s) => !s.dialogue.trim());
  const who = character.kind === "preset" ? PRESETS.find((p) => p.id === character.presetId)?.name : character.name;

  return (
    <NodeShell step="04" title="Final video" output={false} tone={making ? "busy" : ready && !stale ? "ready" : "default"} badge="9:16">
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
              <span>Voice, visuals and captions are being made. This takes a minute or two.</span>
            </>
          ) : (
            <>
              <strong>Your video appears here</strong>
              <span>{script ? "Happy with the script and character? Make the video." : "Write a script first."}</span>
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
        disabled={!script || making || blocked || empty || credits < cost || (Boolean(ready) && !stale)}
        onClick={() => void makeVideo()}
      >
        {making ? "Making your video…" : ready && !stale ? "Video is up to date" : ready ? "Remake video" : "Make my video"}
        {!making && script && (!ready || stale) && <Credits n={cost} />}
      </button>
      {ready && (
        <a className="vc-secondary vc-download nodrag" href={downloadUrl(video.url!)} download>
          ⬇ Download MP4{video.seconds ? ` · ${Math.round(video.seconds)}s` : ""}
        </a>
      )}
      <p className={blocked || stale ? "vc-warn" : "vc-hint"}>
        {blocked
          ? "Confirm image rights in the Character node first."
          : empty
            ? "Every scene needs dialogue."
            : stale
              ? "You changed the script, character or captions since this video was made."
              : "Making the video approves the script and character. The voice is chosen by the character."}
      </p>
    </NodeShell>
  );
}

/** Cloudinary serves the file as an attachment with fl_attachment. */
function downloadUrl(url: string) {
  return url.includes("res.cloudinary.com") ? url.replace("/video/upload/", "/video/upload/fl_attachment/") : url;
}

export default memo(FinalVideoNode);
