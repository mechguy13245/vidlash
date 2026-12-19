"use client";
import { memo, useState } from "react";
import { X, ZoomIn } from "lucide-react";
import { scriptIssue } from "@/lib/canvas/validation";
import { assetsPlan, useStudio } from "@/lib/canvas/store";
import { Credits, teachingStudio, NodeShell } from "./parts";

/**
 * Step 04. After the script and character are approved, every scene gets its
 * voice and image here. The user can look at each frame and re-make one image
 * before previewing the video. Changed scenes are flagged and only they are
 * re-made.
 */
function AssetsNode() {
  const script = useStudio((s) => s.script);
  const character = useStudio((s) => s.character);
  const assets = useStudio((s) => s.assets);
  const generateAssets = useStudio((s) => s.generateAssets);
  const redoImage = useStudio((s) => s.redoImage);
  const [expanded, setExpanded] = useState<number | null>(null);

  const plan = assetsPlan(script, assets, character);
  const selected = expanded === null ? null : plan.rows[expanded];
  const making = assets.status === "making";
  const rendering = useStudio((s) => s.video.status === "making");
  const hasAny = assets.scenes.length > 0;
  const changed = plan.rows.filter((r) => r.status !== "ready").length;
  const blocked = character.kind === "custom" && (teachingStudio || !character.consent);
  const issue = script && scriptIssue(script.scenes, teachingStudio);
  const total = plan.ready && Math.round(assets.scenes.reduce((sum, a) => sum + a.seconds + a.pauseAfterMs / 1000, 0));
  const scriptReady = useStudio((s) => s.scriptStatus === "ready" && !!s.script);
  const tone = !scriptReady ? "locked" : making ? "busy" : plan.ready ? "ready" : hasAny && changed ? "stale" : assets.status === "failed" ? "failed" : "default";

  const label = making
    ? "Making assets…"
    : !hasAny
      ? "Generate assets"
      : changed
        ? `Update ${changed} scene${changed > 1 ? "s" : ""}`
        : plan.ready ? "Assets ready" : "Update assets";

  return (
    <NodeShell step="04" title="Assets" tone={tone} wide badge={script ? `${plan.rows.length} scenes${total ? ` · ~${total}s` : ""}` : undefined}>
      {!script ? (
        <div className="vc-empty">
          <span>Write a script first.</span>
        </div>
      ) : (
        <>
          {making && (
            <div className="vc-assets-status" role="status">
              <strong>{assets.stage ? `${assets.stage.charAt(0).toUpperCase()}${assets.stage.slice(1)}…` : "Starting…"}</strong>
              <div className="vc-progress">
                <span style={{ width: `${Math.max(4, assets.progress)}%` }} />
              </div>
            </div>
          )}
          <ol className={`vc-assets nodrag ${teachingStudio ? "vc-diagrams" : ""}`} aria-label="Scene assets">
            {plan.rows.map((row, i) => {
              const busy = making && assets.making.includes(row.scene.id);
              const a = row.asset;
              return (
                <li key={row.scene.id} className={`vc-asset vc-asset-${busy ? "busy" : row.status}`}>
                  <button
                    type="button"
                    className="vc-asset-enlarge"
                    aria-label={a && !busy ? `Enlarge scene ${i + 1}` : `Scene ${i + 1}`}
                    aria-haspopup="dialog"
                    disabled={!a || busy}
                    onClick={() => setExpanded(i)}
                  >
                    <span className="vc-asset-meta">
                      <span>Scene {i + 1}</span>
                      {!busy && row.status === "changed" && (
                        <span className="vc-asset-flag" title={row.voice && row.image ? "Line and visual changed" : row.voice ? "Line changed: voice will be re-recorded" : "Visual changed: image will be re-made"}>
                          Changed
                        </span>
                      )}
                      {a && !busy && row.status === "ready" && <span>{(a.seconds + a.pauseAfterMs / 1000).toFixed(1)}s</span>}
                      {a && !busy && <ZoomIn size={14} aria-hidden="true" />}
                    </span>
                    <span className="vc-asset-frame">
                      {a && !busy ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={a.image} alt={`Scene ${i + 1}`} loading="lazy" />
                      ) : (
                        <span className={busy ? "vc-asset-shimmer" : "vc-asset-blank"} aria-hidden="true" />
                      )}
                    </span>
                  </button>
                  {!teachingStudio && !issue && a && !busy && !making && !rendering && scriptReady && (
                    <button
                      type="button"
                      className="vc-asset-redo"
                      title={`New image for scene ${i + 1} (included)`}
                      onClick={() => void redoImage(row.scene.id)}
                    >
                      ↻ New image
                    </button>
                  )}
                  <p className="vc-asset-line" title={row.scene.dialogue}>
                    {row.scene.dialogue || <em>No dialogue</em>}
                  </p>
                </li>
              );
            })}
          </ol>
          {selected?.asset && expanded !== null && (
            <dialog
              className="vc-illustration nodrag nopan nowheel"
              aria-labelledby="vc-illustration-title"
              ref={(node) => { if (node && !node.open) node.showModal(); }}
              onClose={() => setExpanded(null)}
              onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
            >
              <header className="vc-row">
                <strong id="vc-illustration-title">
                  Scene {expanded + 1}{selected.status === "changed" ? " · Previous assets" : ""}
                </strong>
                <button type="button" className="vc-ghost" aria-label="Close illustration" onClick={(event) => event.currentTarget.closest("dialog")?.close()}>
                  <X size={20} aria-hidden="true" />
                </button>
              </header>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={selected.asset.image} alt={selected.scene.visual || `Scene ${expanded + 1}`} />
            </dialog>
          )}
        </>
      )}

      <button
        type="button"
        className="vc-primary nodrag"
        disabled={!scriptReady || making || rendering || blocked || !!issue || plan.ready}
        onClick={() => void generateAssets()}
      >
        {label}
        {!making && script && !plan.ready && <Credits n={0} />}
      </button>
      {!making && (blocked || issue || assets.error) && (
        <p className="vc-warn" role="alert">
          {blocked ? teachingStudio ? "Remove the portrait in Style." : "Confirm image rights in Character."
            : issue || assets.error}
        </p>
      )}
    </NodeShell>
  );
}

export default memo(AssetsNode);
